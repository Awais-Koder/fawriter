import { resolve, dirname } from 'path'
import { existsSync } from 'fs'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'
import express from 'express'
import cors from 'cors'
import { createChatRoutes } from './routes/chat.js'
import { createMiscRoutes } from './routes/misc.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: resolve(__dirname, '../.env') })

const app = express()
// Use PORT only when it is a real port (> 0). Some shells export PORT=0, which
// would make Node bind a random port and break the dev proxy on 3003.
const envPort = parseInt(process.env.PORT || '', 10)
const PORT = Number.isInteger(envPort) && envPort > 0 ? envPort : 3003

app.use(cors())
app.use(express.json({ limit: '10mb' }))
app.use(express.static(resolve(__dirname, '../dist')))

// Only AI chat and basic status routes. There are NO routes that read, list,
// search or write files on the server: files are opened and saved in the
// browser from a folder the user picks on their own computer.
app.use('/api', createChatRoutes())
app.use('/api', createMiscRoutes({ __dirname, port: PORT }))

// Unknown API paths always return JSON 404 (never the SPA page).
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found' })
})

// SPA fallback for production
app.get('*', (_req, res) => {
  const indexPath = resolve(__dirname, '../dist/index.html')
  if (existsSync(indexPath)) {
    res.sendFile(indexPath)
  } else {
    res.status(404).send('Not found — run `npm run build` first')
  }
})

app.listen(PORT, () => {
  console.log(`My Editor running at http://localhost:${PORT}`)
})

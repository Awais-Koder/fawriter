import { marked } from 'marked'
import { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, UnderlineType } from 'docx'
import PDFDocument from 'pdfkit'
import mammoth from 'mammoth'
import TurndownService from 'turndown'
import { gfm } from 'turndown-plugin-gfm'
import { PDFParse } from 'pdf-parse'

// ── Helpers ───────────────────────────────────────────────────────────────────

function stripHtml(html) {
  return String(html || '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
}

/** Flatten inline tokens to plain text. */
function inlineText(tokens = []) {
  let out = ''
  for (const t of tokens) {
    switch (t.type) {
      case 'text':
      case 'escape':
        out += t.tokens?.length ? inlineText(t.tokens) : (t.text ?? '')
        break
      case 'strong':
      case 'em':
      case 'del':
        out += inlineText(t.tokens ?? [{ type: 'text', text: t.text ?? '' }])
        break
      case 'codespan':
        out += t.text ?? ''
        break
      case 'br':
        out += '\n'
        break
      case 'link':
        out += inlineText(t.tokens ?? [{ type: 'text', text: t.text ?? '' }])
        if (t.href) out += ` (${t.href})`
        break
      case 'image':
        out += t.text ? `[${t.text}]` : ''
        break
      case 'html':
        out += stripHtml(t.text)
        break
      default:
        if (t.tokens?.length) out += inlineText(t.tokens)
        else if (t.text) out += t.text
    }
  }
  return out
}

/** Walk a list token and return plain-text lines. */
function listLines(token, depth = 0, lines = []) {
  const indent = '  '.repeat(depth)
  let n = 0
  for (const item of token.items ?? []) {
    n += 1
    const marker = token.ordered ? `${typeof token.start === 'number' ? token.start + n - 1 : n}. ` : '- '
    const inner = item.tokens ?? []
    const textParts = []
    const subLists = []
    for (const t of inner) {
      if (t.type === 'list') subLists.push(t)
      else if (t.type === 'text') textParts.push(inlineText(t.tokens ?? [{ type: 'text', text: t.text ?? '' }]))
      else if (t.type === 'paragraph') textParts.push(inlineText(t.tokens ?? [{ type: 'text', text: t.text ?? '' }]))
      else if (t.type === 'checkbox') continue
    }
    const text = textParts.join(' ').trim()
    const box = item.task ? (item.checked ? '[x] ' : '[ ] ') : ''
    lines.push(`${indent}${marker}${box}${text}`)
    for (const sub of subLists) listLines(sub, depth + 1, lines)
  }
  return lines
}

// ── Markdown → plain text ─────────────────────────────────────────────────────

export function markdownToText(markdown) {
  const tokens = marked.lexer(markdown || '')
  const chunks = []

  const walk = (list, opts = {}) => {
    for (const t of list) {
      switch (t.type) {
        case 'space':
          break
        case 'heading':
          chunks.push(inlineText(t.tokens ?? [{ type: 'text', text: t.text }]))
          break
        case 'paragraph':
          chunks.push(opts.quote
            ? inlineText(t.tokens).split('\n').map(l => `> ${l}`).join('\n')
            : inlineText(t.tokens))
          break
        case 'blockquote':
          walk(t.tokens ?? [], { ...opts, quote: true })
          break
        case 'code':
          chunks.push(t.text ?? '')
          break
        case 'list':
          chunks.push(listLines(t).join('\n'))
          break
        case 'table':
          for (const row of [t.header, ...(t.rows ?? [])]) {
            chunks.push(row.map(cell => inlineText(cell.tokens ?? [{ type: 'text', text: cell.text }]).replace(/\s+/g, ' ').trim()).join(' | '))
          }
          break
        case 'hr':
          chunks.push('──────────')
          break
        case 'html':
          chunks.push(stripHtml(t.text))
          break
        default:
          if (t.text) chunks.push(t.text)
      }
    }
  }

  walk(tokens)
  return chunks.join('\n\n').replace(/\n{3,}/g, '\n\n').trim() + '\n'
}

// ── Markdown → DOCX ───────────────────────────────────────────────────────────

const HEADINGS = [
  HeadingLevel.HEADING_1,
  HeadingLevel.HEADING_2,
  HeadingLevel.HEADING_3,
  HeadingLevel.HEADING_4,
  HeadingLevel.HEADING_5,
  HeadingLevel.HEADING_6,
]

function inlineDocx(tokens = [], base = {}) {
  const runs = []
  for (const t of tokens) {
    switch (t.type) {
      case 'text':
      case 'escape':
        if (t.tokens?.length) runs.push(...inlineDocx(t.tokens, base))
        else if (t.text) runs.push(new TextRun({ text: t.text, ...base }))
        break
      case 'strong':
        runs.push(...inlineDocx(t.tokens ?? [{ type: 'text', text: t.text }], { ...base, bold: true }))
        break
      case 'em':
        runs.push(...inlineDocx(t.tokens ?? [{ type: 'text', text: t.text }], { ...base, italics: true }))
        break
      case 'del':
        runs.push(...inlineDocx(t.tokens ?? [{ type: 'text', text: t.text }], { ...base, strike: true }))
        break
      case 'codespan':
        runs.push(new TextRun({ text: t.text ?? '', ...base, font: 'Consolas', size: 20 }))
        break
      case 'br':
        runs.push(new TextRun({ text: '', break: 1 }))
        break
      case 'link': {
        runs.push(...inlineDocx(t.tokens ?? [{ type: 'text', text: t.text }], { ...base, underline: { type: UnderlineType.SINGLE }, color: '1D4ED8' }))
        if (t.href) runs.push(new TextRun({ text: ` (${t.href})`, ...base, color: '6B7280' }))
        break
      }
      case 'image':
        runs.push(new TextRun({ text: t.text ? `[Image: ${t.text}]` : '[Image]', ...base, italics: true }))
        break
      case 'html': {
        const txt = stripHtml(t.text)
        if (txt) runs.push(new TextRun({ text: txt, ...base }))
        break
      }
      default:
        if (t.tokens?.length) runs.push(...inlineDocx(t.tokens, base))
        else if (t.text) runs.push(new TextRun({ text: t.text, ...base }))
    }
  }
  return runs
}

function listDocx(token, level, out) {
  let n = 0
  for (const item of token.items ?? []) {
    n += 1
    const prefix = token.ordered
      ? `${typeof token.start === 'number' ? token.start + n - 1 : n}. `
      : '- '
    const box = item.task ? (item.checked ? '[x] ' : '[ ] ') : ''
    const inner = item.tokens ?? []
    const subLists = inner.filter(t => t.type === 'list')
    const inlineTokens = []
    for (const t of inner) {
      if (t.type === 'list') continue
      if (t.type === 'checkbox') continue
      if (t.type === 'text' || t.type === 'paragraph') inlineTokens.push(...(t.tokens ?? [{ type: 'text', text: t.text ?? '' }]))
      else inlineTokens.push(t)
    }
    out.push(new Paragraph({
      children: [new TextRun({ text: prefix + box }), ...inlineDocx(inlineTokens)],
      indent: { left: 360 * (level + 1) },
      spacing: { after: 60 },
    }))
    for (const sub of subLists) listDocx(sub, level + 1, out)
  }
}

function blocksToDocx(tokens, out, opts = {}) {
  for (const t of tokens) {
    switch (t.type) {
      case 'space':
        break
      case 'heading': {
        const depth = Math.min(Math.max(t.depth || 1, 1), 6)
        out.push(new Paragraph({
          heading: HEADINGS[depth - 1],
          children: inlineDocx(t.tokens ?? [{ type: 'text', text: t.text }]),
          spacing: { before: 240, after: 120 },
        }))
        break
      }
      case 'paragraph':
        out.push(new Paragraph({
          children: inlineDocx(t.tokens ?? [{ type: 'text', text: t.text }], opts.quote ? { italics: true, color: '4B5563' } : {}),
          spacing: { after: 120 },
          ...(opts.quote ? { indent: { left: 720 } } : {}),
        }))
        break
      case 'blockquote':
        blocksToDocx(t.tokens ?? [], out, { ...opts, quote: true })
        break
      case 'code':
        for (const line of (t.text ?? '').split('\n')) {
          out.push(new Paragraph({
            children: [new TextRun({ text: line || ' ', font: 'Consolas', size: 18 })],
            indent: { left: 360 },
            spacing: { after: 0 },
          }))
        }
        out.push(new Paragraph({ children: [new TextRun('')], spacing: { after: 60 } }))
        break
      case 'list':
        listDocx(t, 0, out)
        break
      case 'table': {
        const toRow = (cells, header) => new TableRow({
          tableHeader: header,
          children: cells.map(cell => new TableCell({
            children: [new Paragraph({
              children: inlineDocx(cell.tokens ?? [{ type: 'text', text: cell.text }], header ? { bold: true } : {}),
            })],
          })),
        })
        out.push(new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            toRow(t.header ?? [], true),
            ...(t.rows ?? []).map(r => toRow(r, false)),
          ],
        }))
        out.push(new Paragraph({ children: [new TextRun('')], spacing: { after: 60 } }))
        break
      }
      case 'hr':
        out.push(new Paragraph({
          children: [new TextRun({ text: '─'.repeat(48), color: '9CA3AF' })],
          spacing: { before: 120, after: 120 },
        }))
        break
      case 'html': {
        const txt = stripHtml(t.text)
        if (txt.trim()) out.push(new Paragraph({ children: [new TextRun(txt)], spacing: { after: 120 } }))
        break
      }
      default:
        if (t.text) out.push(new Paragraph({ children: [new TextRun(t.text)], spacing: { after: 120 } }))
    }
  }
}

export async function markdownToDocx(markdown, title = 'Document') {
  const tokens = marked.lexer(markdown || '')
  const children = []
  blocksToDocx(tokens, children)
  if (children.length === 0) children.push(new Paragraph({ children: [new TextRun('')] }))

  const doc = new Document({
    creator: 'AI Writer',
    title,
    description: `Exported from AI Writer`,
    sections: [{ properties: {}, children }],
  })
  return Packer.toBuffer(doc)
}

// ── Markdown → PDF ────────────────────────────────────────────────────────────

const PDF_HEADING_SIZE = { 1: 24, 2: 20, 3: 16, 4: 14, 5: 12.5, 6: 11.5 }

export function markdownToPdf(markdown, title = 'Document') {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margins: { top: 64, bottom: 64, left: 68, right: 68 },
        bufferPages: true,
        info: { Title: title, Creator: 'AI Writer' },
      })
      const chunks = []
      doc.on('data', c => chunks.push(c))
      doc.on('end', () => resolve(Buffer.concat(chunks)))
      doc.on('error', reject)

      const writeList = (token, depth = 0) => {
        let n = 0
        for (const item of token.items ?? []) {
          n += 1
          const marker = token.ordered ? `${n}. ` : '• '
          const box = item.task ? (item.checked ? '[x] ' : '[ ] ') : ''
          const inner = item.tokens ?? []
          const subs = inner.filter(t => t.type === 'list')
          const textParts = []
          for (const t of inner) {
            if (t.type === 'list' || t.type === 'checkbox') continue
            if (t.type === 'text' || t.type === 'paragraph') textParts.push(inlineText(t.tokens ?? [{ type: 'text', text: t.text ?? '' }]))
            else textParts.push(inlineText([t]))
          }
          doc.font('Helvetica').fontSize(11).fillColor('#111827')
          doc.text(`${marker}${box}${textParts.join(' ').trim()}`, { indent: 16 * (depth + 1), paragraphGap: 4 })
          for (const sub of subs) writeList(sub, depth + 1)
        }
      }

      const walk = (tokens, opts = {}) => {
        for (const t of tokens) {
          switch (t.type) {
            case 'space':
              break
            case 'heading': {
              const depth = Math.min(Math.max(t.depth || 1, 1), 6)
              doc.moveDown(0.6)
              doc.font('Helvetica-Bold').fontSize(PDF_HEADING_SIZE[depth]).fillColor('#111827')
              doc.text(inlineText(t.tokens ?? [{ type: 'text', text: t.text }]), { paragraphGap: 6 })
              break
            }
            case 'paragraph': {
              const text = inlineText(t.tokens ?? [{ type: 'text', text: t.text }])
              if (opts.quote) {
                doc.font('Helvetica-Oblique').fontSize(11).fillColor('#4B5563')
                doc.text(text, { indent: 24, paragraphGap: 6 })
              } else {
                doc.font('Helvetica').fontSize(11).fillColor('#111827')
                doc.text(text, { paragraphGap: 8, lineGap: 2 })
              }
              break
            }
            case 'blockquote':
              walk(t.tokens ?? [], { ...opts, quote: true })
              break
            case 'code':
              doc.font('Courier').fontSize(9).fillColor('#374151')
              doc.text(t.text ?? '', { indent: 16, paragraphGap: 8 })
              break
            case 'list':
              writeList(t)
              doc.moveDown(0.3)
              break
            case 'table': {
              const rows = [t.header, ...(t.rows ?? [])].filter(Boolean)
              rows.forEach((row, i) => {
                const line = row.map(cell => inlineText(cell.tokens ?? [{ type: 'text', text: cell.text }]).replace(/\s+/g, ' ').trim()).join('  |  ')
                doc.font(i === 0 ? 'Helvetica-Bold' : 'Helvetica').fontSize(9.5).fillColor('#111827')
                doc.text(line, { paragraphGap: 3 })
              })
              doc.moveDown(0.4)
              break
            }
            case 'hr':
              doc.moveDown(0.4)
              doc.strokeColor('#9CA3AF').lineWidth(0.8)
                .moveTo(doc.page.margins.left, doc.y)
                .lineTo(doc.page.width - doc.page.margins.right, doc.y)
                .stroke()
              doc.moveDown(0.6)
              break
            case 'html': {
              const txt = stripHtml(t.text)
              if (txt.trim()) {
                doc.font('Helvetica').fontSize(11).fillColor('#111827')
                doc.text(txt.trim(), { paragraphGap: 8 })
              }
              break
            }
            default: {
              const txt = t.text ? inlineText([t]) : ''
              if (txt.trim()) {
                doc.font('Helvetica').fontSize(11).fillColor('#111827')
                doc.text(txt.trim(), { paragraphGap: 8 })
              }
            }
          }
        }
      }

      walk(marked.lexer(markdown || ''))

      // Page numbers in the footer
      const range = doc.bufferedPageRange()
      for (let i = 0; i < range.count; i++) {
        doc.switchToPage(range.start + i)
        const oldBottom = doc.page.margins.bottom
        doc.page.margins.bottom = 0
        doc.font('Helvetica').fontSize(9).fillColor('#9CA3AF')
        doc.text(`Page ${i + 1} of ${range.count}`, 0, doc.page.height - 40, { align: 'center', width: doc.page.width })
        doc.page.margins.bottom = oldBottom
      }

      doc.end()
    } catch (err) {
      reject(err)
    }
  })
}

// ── DOCX → Markdown / text ────────────────────────────────────────────────────

export async function docxToMarkdown(buffer) {
  const result = await mammoth.convertToHtml({ buffer })
  // Simplify Word's nested paragraphs inside list items and table cells so the
  // markdown converter gets clean, single-line items.
  const html = (result.value || '')
    .replace(/<(td|th)([^>]*)>\s*<p>(.*?)<\/p>\s*<\/\1>/gs, '<$1$2>$3</$1>')
    .replace(/<li>\s*<p>(.*?)<\/p>\s*<\/li>/gs, '<li>$1</li>')
  const turndown = new TurndownService({
    headingStyle: 'atx',
    codeBlockStyle: 'fenced',
    bulletListMarker: '-',
    emDelimiter: '_',
  })
  turndown.use(gfm)
  const md = turndown.turndown(html)

  // Turndown escapes characters that look like markdown (e.g. "\\- item", "1\\.")
  // at the start of lines. Undo that so lists are easy to edit.
  const lines = md.replace(/\n{3,}/g, '\n\n').split('\n')
  const out = []
  for (const line of lines) {
    const listMatch = line.match(/^(\s*)(\\[-*+]|\d+\\\.)\s+(.*)$/)
    if (listMatch) {
      const marker = listMatch[2].replace(/\\/g, '')
      const style = /^\d/.test(marker) ? 'ol' : 'ul'
      const item = `${listMatch[1]}${marker} ${listMatch[3]}`
      // Drop the blank line turndown puts between list items
      if (out.length >= 2 && out[out.length - 1] === '' && /^\s*(?:- |\d+\. )/.test(out[out.length - 2])) {
        out.pop()
      }
      // Add a blank line when the list type changes (bullets -> numbers)
      if (out.length > 0) {
        const prev = out[out.length - 1]
        const prevMatch = prev.match(/^\s*(- |\d+\. )/)
        if (prevMatch) {
          const prevStyle = /^\s*\d/.test(prev) ? 'ol' : 'ul'
          if (prevStyle !== style) out.push('')
        }
      }
      out.push(item)
    } else {
      out.push(line)
    }
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n'
}

// ── PDF → text ────────────────────────────────────────────────────────────────

export async function pdfToText(buffer) {
  const parser = new PDFParse({ data: buffer })
  try {
    const result = await parser.getText()
    const text = (result.text || '')
      .split('\n')
      .map(line => line.replace(/\s+$/g, ''))
      .filter(line => !/^-- \d+ of \d+ --$/.test(line.trim()))
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
    return text + '\n'
  } finally {
    await parser.destroy().catch(() => {})
  }
}

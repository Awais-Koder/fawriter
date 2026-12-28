// Base URL for the app when it is served under a sub-path (for example
// https://awais.cc/fawriter/). In local dev BASE_URL is "/", so APP_BASE is "".
const rawBase = import.meta.env.BASE_URL || '/'
export const APP_BASE = rawBase.replace(/\/+$/, '')

/** Build a URL for an API or asset path that respects the deploy sub-path. */
export function apiUrl(path: string): string {
  const p = path.startsWith('/') ? path : `/${path}`
  return `${APP_BASE}${p}`
}

/** WebSocket URL for live sync, matching the current page host and protocol. */
export function wsUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${proto}//${window.location.host}${APP_BASE}/ws`
}

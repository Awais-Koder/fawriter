/**
 * Read a JSON response safely. Gives a clear error for empty bodies and for
 * non-JSON error pages (for example a proxy error when the server is down).
 */
export async function readJson<T>(res: Response, fallbackMessage = 'Request failed'): Promise<T> {
  const text = await res.text()
  let data: unknown = null
  if (text) {
    try { data = JSON.parse(text) } catch { data = null }
  }

  if (!res.ok) {
    const message = (data as { error?: string } | null)?.error
    throw new Error(message || `${fallbackMessage} (${res.status})`)
  }
  if (data === null) {
    throw new Error(`${fallbackMessage}: the server returned an empty response`)
  }
  return data as T
}

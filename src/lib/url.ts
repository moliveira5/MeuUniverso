/** Completa o endereço com https:// e só aceita http(s). Devolve null se não for um endereço válido. */
export function parseUrl(text: string): string | null {
  const value = text.trim()
  if (!value) return null
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(value) && !/^[^/]+:\d/.test(value) ? value : `https://${value}`)
    const web = url.protocol === 'https:' || url.protocol === 'http:'
    return web && (url.hostname.includes('.') || url.hostname === 'localhost') ? url.href : null
  } catch {
    return null
  }
}

export function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

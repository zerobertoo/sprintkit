export interface CardNote {
  label: string
  url: string
}

const WEB_PROTOCOLS: readonly string[] = ['http:', 'https:']

// Credentials in a link are refused: they would be shown to everyone and are a classic phishing shape.
export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return WEB_PROTOCOLS.includes(url.protocol) && url.username === '' && url.password === ''
  } catch {
    return false
  }
}

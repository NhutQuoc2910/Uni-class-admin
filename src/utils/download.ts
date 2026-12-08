export function parseFileName(disposition: unknown, fallback: string): string {
  if (typeof disposition !== 'string' || !disposition) {
    return fallback
  }
  const utf8Match = /filename\*=UTF-8''([^;\n]+)/i.exec(disposition)
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim().replace(/^"|"$/g, ''))
    } catch {
      return utf8Match[1].trim()
    }
  }
  const quotedMatch = /filename="([^"]+)"/i.exec(disposition)
  if (quotedMatch?.[1]) {
    return quotedMatch[1].trim()
  }
  const bareMatch = /filename=([^;\n]+)/i.exec(disposition)
  if (bareMatch?.[1]) {
    return bareMatch[1].trim()
  }
  return fallback
}

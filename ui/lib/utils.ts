export const COMPANION_URL = "https://github.com/Sanjay-George/document.io#quick-start"

const SAFE_URL_PROTOCOLS = ["http:", "https:"]

/**
 * Return `url`'s href only if it is an absolute http(s) URL, otherwise `null`.
 * Documentation URLs are user-provided text that later flows into
 * `window.open`, so dangerous schemes (`javascript:`, `data:`, `vbscript:`)
 * must never reach a navigation call. Parsing via the URL constructor also
 * rejects scheme-less input and obfuscated schemes (leading whitespace, etc.).
 */
export function safeUrl(url: string): string | null {
  try {
    const parsed = new URL(url)
    return SAFE_URL_PROTOCOLS.includes(parsed.protocol) ? parsed.href : null
  } catch {
    return null
  }
}

/**
 * Reads a typed web address. Without `http(s)://` it needs a dot in its host, or to
 * be localhost, and gets https (http for a local one). Null when it isn't one.
 */
export function parseWebAddress(typed: string): string | null {
  const address = typed.trim()
  if (/^[a-z][a-z\d+.-]*:\/\//i.test(address)) return safeUrl(address)

  const host = address.split(/[/?#:]/)[0]
  if (/\s/.test(host)) return null
  if (/^(.+\.)?localhost$|^127\./i.test(host)) return safeUrl(`http://${address}`)
  return host.includes(".") ? safeUrl(`https://${address}`) : null
}

/** Adds query parameters before any `#hash`, leaving the rest of the URL as it is. */
export function addQueryParams(url: string, params: Record<string, string>): string {
  const parsed = new URL(url)
  const added = new URLSearchParams(params).toString()
  parsed.search = parsed.search ? `${parsed.search}&${added}` : added
  return parsed.href
}

/** True when any field contains the query, ignoring case and outer spaces. */
export function matchesSearch(query: string, ...fields: (string | null | undefined)[]): boolean {
  const needle = query.trim().toLowerCase()
  return fields.some((field) => (field || "").toLowerCase().includes(needle))
}

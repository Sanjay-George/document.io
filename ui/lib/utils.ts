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

/** True when any field contains the query, ignoring case and outer spaces. */
export function matchesSearch(query: string, ...fields: (string | null | undefined)[]): boolean {
  const needle = query.trim().toLowerCase()
  return fields.some((field) => (field || "").toLowerCase().includes(needle))
}

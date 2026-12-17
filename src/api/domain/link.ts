export class InvalidLinkError extends Error {}

// We accept standard public web links only: http(s) and a domain name.
export function parseLink(link: string): URL {
  const url = URL.canParse(link) ? new URL(link) : null

  const isWeb = url?.protocol === "http:" || url?.protocol === "https:"
  const isDomain = /\.[a-z]{2,}\.?$/i.test(url?.hostname ?? "") // not an IP or "localhost"

  if (!url || !isWeb || !isDomain) throw new InvalidLinkError(`Not a public web link: ${link}`)

  url.hash = "" // "#section" points to the same page
  return url
}

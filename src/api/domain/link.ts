// We accept standard public web links only: http(s) and a domain name.
export function parseLink(link: string): URL {
  const url = URL.canParse(link) ? new URL(link) : null

  const isWeb = url?.protocol === "http:" || url?.protocol === "https:"
  const isDomain = /\.[a-z]{2,}\.?$/i.test(url?.hostname ?? "") // not an IP or "localhost"

  if (!url || !isWeb || !isDomain) throw new Error(`Not a public web link: ${link}`)
  return url
}

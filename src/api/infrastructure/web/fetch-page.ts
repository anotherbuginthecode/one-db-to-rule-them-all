import type { FetchPage } from "../../application/ports"

export const fetchPage: FetchPage = async (url) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) })

  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url.href}`)
  if (!response.headers.get("content-type")?.includes("text/html")) {
    throw new Error(`Not an HTML page: ${url.href}`)
  }

  // response.url is the final address, after any redirect.
  return { url: response.url, html: await response.text() }
}

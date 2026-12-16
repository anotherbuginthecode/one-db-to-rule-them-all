import { parseLink } from "../domain/link"
import type { Article } from "../domain/page"
import type { FetchPage, ToMarkdown } from "./ports"

type Deps = { fetchPage: FetchPage; toMarkdown: ToMarkdown }

export async function convertPage(link: string, { fetchPage, toMarkdown }: Deps): Promise<Article> {
  const page = await fetchPage(parseLink(link))
  return { url: page.url, ...toMarkdown(page) }
}

// What the use cases need from the outside world. Infrastructure provides it.
import type { Page } from "../domain/page"

export type FetchPage = (url: URL) => Promise<Page>

export type ToMarkdown = (page: Page) => { title: string; markdown: string }

export type Embed = (text: string) => Promise<number[]>

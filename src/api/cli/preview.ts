// Try the conversion on one link:  pnpm preview <url> [--chunks]
import { convertPage } from "../application/convert-page"
import { chunkMarkdown } from "../domain/chunk"
import { fetchPage } from "../infrastructure/web/fetch-page"
import { toMarkdown } from "../infrastructure/web/to-markdown"

const link = process.argv[2]
if (!link) throw new Error("Usage: pnpm preview <url>")

const { title, markdown } = await convertPage(link, { fetchPage, toMarkdown })

if (process.argv.includes("--chunks")) {
  for (const c of chunkMarkdown(markdown)) {
    console.log(`--- ${c.position} | ${c.headingPath} | ${c.content.length} chars\n${c.content}\n`)
  }
} else {
  console.log(`# ${title}\n\n${markdown}`)
}

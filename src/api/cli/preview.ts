// Try the conversion on one link:  pnpm preview <url>
import { convertPage } from "../application/convert-page"
import { fetchPage } from "../infrastructure/web/fetch-page"
import { toMarkdown } from "../infrastructure/web/to-markdown"

const link = process.argv[2]
if (!link) throw new Error("Usage: pnpm preview <url>")

const { title, markdown } = await convertPage(link, { fetchPage, toMarkdown })

console.log(`# ${title}\n\n${markdown}`)

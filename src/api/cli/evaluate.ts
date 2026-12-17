// Compares the three search modes on known questions:  pnpm evaluate
import { readFile } from "node:fs/promises"
import { search } from "../application/search"
import { SEARCH_MODES } from "../domain/search"
import { embed } from "../infrastructure/openai/embed"
import { createFindChunks } from "../infrastructure/postgres/find-chunks"
import { pool } from "../infrastructure/postgres/pool"

const file = new URL("../../../eval/questions.json", import.meta.url)
const questions: { question: string; expect: string }[] = JSON.parse(await readFile(file, "utf8"))
const findChunks = createFindChunks(pool)

// The position of the first result that contains the expected text, 0 if none.
const rows = []
for (const { question, expect } of questions) {
  const row: Record<string, string | number> = { question: question.slice(0, 50) }
  for (const mode of SEARCH_MODES) {
    const results = await search(question, { mode }, { embed, findChunks })
    const text = (r: (typeof results)[number]) => `${r.headingPath}\n${r.content}`.toLowerCase()
    row[mode] = results.findIndex((r) => text(r).includes(expect.toLowerCase())) + 1
  }
  rows.push(row)
}

console.table(rows)
for (const mode of SEARCH_MODES) {
  const first = rows.filter((r) => r[mode] === 1).length
  const top5 = rows.filter((r) => r[mode] !== 0).length
  console.log(`${mode.padEnd(6)} first: ${first}/${rows.length}  top 5: ${top5}/${rows.length}`)
}
await pool.end()

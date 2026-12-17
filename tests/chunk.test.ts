import { expect, test } from "vitest"
import { chunkMarkdown } from "../src/api/domain/chunk"

test("remembers the headings above each chunk", () => {
  const chunks = chunkMarkdown("# Queues\n\nIntro\n\n## Retries\n\nTry again\n\n# Cache\n\nFast")

  expect(chunks.map((c) => c.headingPath)).toEqual(["Queues", "Queues > Retries", "Cache"])
})

test("splits a long section and repeats the short last paragraph", () => {
  const chunks = chunkMarkdown("aaaaaaaa\n\nbbbb\n\ncccccccc", 15, 5)

  expect(chunks.map((c) => c.content)).toEqual(["aaaaaaaa\n\nbbbb", "bbbb\n\ncccccccc"])
})

test("does not read a code comment as a heading", () => {
  const code = "```sh\n# install\n\nnpm i\n```"

  const chunks = chunkMarkdown(code)

  expect(chunks).toEqual([{ position: 0, headingPath: "", content: code }])
})

test("cuts a huge code block into valid code blocks", () => {
  const chunks = chunkMarkdown("```sql\nSELECT 1;\nSELECT 2;\n```", 20)

  expect(chunks.map((c) => c.content)).toEqual(["```sql\nSELECT 1;\n```", "```sql\nSELECT 2;\n```"])
})

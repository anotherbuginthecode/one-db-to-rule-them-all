import { expect, test, vi } from "vitest"
import { ingestPage } from "../src/api/application/ingest-page"

// Fakes for everything outside: no network, OpenAI or database.
function fakes() {
  const saved = new Map<string, string>()

  return {
    fetchPage: async (url: URL) => ({ url: url.href, html: "" }),
    toMarkdown: () => ({ title: "Title", markdown: "# Hello\n\nWorld" }),
    embed: vi.fn(async (texts: string[]) => texts.map(() => [1])),
    documents: {
      findByUrl: async (url: string) =>
        saved.has(url) ? { status: "ready", contentHash: saved.get(url)! } : null,
      save: vi.fn(async (article: { url: string }, hash: string) => {
        saved.set(article.url, hash)
      }),
      saveFailure: vi.fn(async () => {}),
      list: async () => [],
    },
  }
}

test("embeds each chunk with its title and heading", async () => {
  const deps = fakes()

  const result = await ingestPage("https://example.com", deps)

  expect(result).toMatchObject({ status: "ingested", chunks: 1 })
  expect(deps.embed).toHaveBeenCalledWith(["Title\n\nHello\n\nWorld"])
})

test("skips a page that did not change", async () => {
  const deps = fakes()
  await ingestPage("https://example.com", deps)

  const second = await ingestPage("https://example.com", deps)

  expect(second.status).toBe("unchanged")
  expect(deps.embed).toHaveBeenCalledTimes(1)
})

test("records why a page failed", async () => {
  const deps = fakes()
  deps.embed.mockRejectedValue(new Error("quota exceeded"))

  await expect(ingestPage("https://example.com", deps)).rejects.toThrow("quota")

  expect(deps.documents.saveFailure).toHaveBeenCalledWith("https://example.com/", "quota exceeded")
})

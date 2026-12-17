import { expect, test, vi } from "vitest"
import { ask, NO_ANSWER } from "../src/api/application/ask"

const chunk = (url: string) => ({ url, title: "T", headingPath: "H", content: "C", score: 1 })

const fakes = (results = [chunk("https://a.com"), chunk("https://b.com")]) => ({
  embed: async () => [[1]],
  findChunks: async () => results,
  complete: vi.fn(async () => "Use SKIP LOCKED [2]."),
})

test("returns only the sources the answer cites", async () => {
  const { sources } = await ask("How?", fakes())

  expect(sources).toEqual([{ number: 2, url: "https://b.com", title: "T", headingPath: "H" }])
})

test("does not call the model when nothing is found", async () => {
  const deps = fakes([])

  const { answer } = await ask("How?", deps)

  expect(answer).toBe(NO_ANSWER)
  expect(deps.complete).not.toHaveBeenCalled()
})

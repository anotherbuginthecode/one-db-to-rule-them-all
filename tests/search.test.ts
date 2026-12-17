import { expect, test, vi } from "vitest"
import { search } from "../src/api/application/search"

const fakes = () => ({ embed: vi.fn(async () => [[1]]), findChunks: vi.fn(async () => []) })

test("searches both ways by default", async () => {
  const deps = fakes()

  await search("queues", {}, deps)

  expect(deps.findChunks).toHaveBeenCalledWith({ text: "queues", embedding: [1], mode: "hybrid", limit: 5 })
})

test("does not pay for an embedding in text mode", async () => {
  const deps = fakes()

  await search("queues", { mode: "text" }, deps)

  expect(deps.embed).not.toHaveBeenCalled()
})

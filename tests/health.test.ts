import { expect, test } from "vitest"
import { createApp } from "../src/api/http/app"

const appWith = (checkDatabase: () => Promise<void>) =>
  createApp({
    checkDatabase,
    ingestPage: async (url) => ({ url, status: "ingested" }),
    listDocuments: async () => [],
    search: async () => [],
    ask: async () => ({ answer: "", sources: [] }),
  })

test("is ok when the database answers", async () => {
  const res = await appWith(async () => {}).request("/health")

  expect(res.status).toBe(200)
})

test("is unavailable when the database is down", async () => {
  const app = appWith(async () => {
    throw new Error("connection refused")
  })

  const res = await app.request("/health")

  expect(res.status).toBe(503)
})

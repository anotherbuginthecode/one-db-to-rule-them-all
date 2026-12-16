import { expect, test } from "vitest"
import { createApp } from "../src/api/http/app"

test("is ok when the database answers", async () => {
  const app = createApp({ checkDatabase: async () => {} })

  const res = await app.request("/health")

  expect(res.status).toBe(200)
})

test("is unavailable when the database is down", async () => {
  const app = createApp({
    checkDatabase: async () => {
      throw new Error("connection refused")
    },
  })

  const res = await app.request("/health")

  expect(res.status).toBe(503)
})

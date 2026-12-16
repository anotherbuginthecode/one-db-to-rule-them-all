import { expect, test } from "vitest"
import { pendingMigrations } from "../src/api/infrastructure/postgres/pending-migrations"

test("returns only new SQL files, in order", () => {
  const files = ["002-b.sql", "notes.md", "001-a.sql", "003-c.sql"]

  const pending = pendingMigrations(files, ["001-a.sql"])

  expect(pending).toEqual(["002-b.sql", "003-c.sql"])
})

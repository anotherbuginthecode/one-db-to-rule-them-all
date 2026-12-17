import { expect, test } from "vitest"
import { parseLink } from "../src/api/domain/link"

test("accepts a public web link", () => {
  expect(parseLink("https://example.com/post").hostname).toBe("example.com")
})

test.each(["not a link", "ftp://example.com", "http://127.0.0.1", "http://localhost:3000"])(
  "refuses %s",
  (link) => {
    expect(() => parseLink(link)).toThrow("Not a public web link")
  },
)

test("ignores the #section part", () => {
  expect(parseLink("https://example.com/post#intro").href).toBe("https://example.com/post")
})

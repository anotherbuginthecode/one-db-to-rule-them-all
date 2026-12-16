import { expect, test } from "vitest"
import { convertPage } from "../src/api/application/convert-page"

test("fetches a link and returns it as Markdown", async () => {
  // Fakes instead of the network: that's what the ports are for.
  const article = await convertPage("https://example.com", {
    fetchPage: async (url) => ({ url: url.href, html: "<p>Hi</p>" }),
    toMarkdown: () => ({ title: "Title", markdown: "Hi" }),
  })

  expect(article).toEqual({ url: "https://example.com/", title: "Title", markdown: "Hi" })
})

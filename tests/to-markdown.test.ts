import { expect, test } from "vitest"
import { toMarkdown } from "../src/api/infrastructure/web/to-markdown"

const html = `
  <title>Queues</title>
  <nav><a href="/">Home</a></nav>
  <article>
    <h2>Retries<a href="#retries">#</a></h2>
    <img src="/d.png" alt="Retry diagram">
    <p>A worker retries a failed job a few times before giving up on it for good.</p>
    <pre><code class="language-sql">SELECT 1;
SELECT 2;</code></pre>
    <p>Read the <a href="/docs">documentation</a> to learn how retries are configured.</p>
  </article>
  <footer>Copyright</footer>`

const { markdown } = toMarkdown({ html, url: "https://example.com/post" })

test("keeps the article and drops the menu and footer", () => {
  expect(markdown).toContain("## Retries")
  expect(markdown).not.toContain("Home")
  expect(markdown).not.toContain("Copyright")
})

test("removes heading anchors and image links", () => {
  expect(markdown).toContain("## Retries\n")
  expect(markdown).toContain("Retry diagram")
  expect(markdown).not.toContain("d.png")
})

test("keeps code blocks with their language", () => {
  expect(markdown).toContain("```sql\nSELECT 1;\nSELECT 2;\n```")
})

test("makes relative links absolute", () => {
  expect(markdown).toContain("(https://example.com/docs)")
})

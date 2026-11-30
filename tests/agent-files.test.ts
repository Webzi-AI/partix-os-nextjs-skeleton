import { readFileSync } from "node:fs"
import { expect, it } from "vitest"

it("CLAUDE.md and AGENTS.md hold the same text", () => {
  const root = new URL("..", import.meta.url)
  expect(readFileSync(new URL("CLAUDE.md", root), "utf8")).toBe(
    readFileSync(new URL("AGENTS.md", root), "utf8")
  )
})

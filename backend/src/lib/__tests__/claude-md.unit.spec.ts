import { readdirSync, readFileSync } from "fs"
import { join, resolve } from "path"

const ROOT = resolve(__dirname, "../../../..")
const NOTES = "docs/dev/notes"
const FILES = ["CLAUDE.md", ...readdirSync(join(ROOT, NOTES)).filter((f) => f.endsWith(".md")).map((f) => `${NOTES}/${f}`)]

/**
 * CLAUDE.md (docs/dev/conventions.md includes it) and the notes it points to are also pages of the docs site, and VitePress reads text like <category> that is not
 * inside backticks as an HTML tag: the docs image then fails to build and the whole deploy stops (25 Nov 2026, "Element is missing end
 * tag"). The docs build only runs in a deploy, so this test is the early warning.
 */
describe("CLAUDE.md and its notes", () => {
  it.each(FILES)("%s has no tag-like text outside backticks and code blocks", (file) => {
    const text = readFileSync(join(ROOT, file), "utf8")
    const found: string[] = []
    let inCode = false
    text.split("\n").forEach((line, i) => {
      if (line.trim().startsWith("```")) { inCode = !inCode; return }
      if (inCode) return
      const plain = line.replace(/`[^`]*`/g, "")
      for (const m of plain.matchAll(/<\/?[A-Za-z][^>\s]*>?/g)) found.push(`line ${i + 1}: ${m[0]} (${plain.slice(Math.max(0, (m.index ?? 0) - 30), (m.index ?? 0) + 30).trim()})`)
    })
    const hint = "put it in backticks or reword it: the docs site would read it as an HTML tag"
    expect({ hint, found }).toEqual({ hint, found: [] })
  })
})

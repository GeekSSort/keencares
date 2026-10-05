import { readFileSync } from "node:fs"
import { resolve } from "node:path"

// The guide is the root README, one page per numbered section, so the manual
// is written once. A section starts at `<a id="slug"></a>` followed by `## `.
export function sections(docsDir = process.cwd()) {
  const parts = readFileSync(resolve(docsDir, "../README.md"), "utf8").split(
    /^<a id="([\w-]+)"><\/a>\n+(?=## )/m
  )
  const out: { slug: string; title: string; content: string }[] = []
  for (let i = 1; i < parts.length; i += 2) {
    const body = parts[i + 1]
    out.push({
      slug: parts[i],
      title: body.match(/^## \S+ \d+\. (.+)$/m)![1],
      content: body
        .replace(/^## \S+ \d+\. /m, "# ")
        .replace(/^#(#+ )/gm, "$1") // sub-headings move up one level
        .replace(/src="docs\//g, 'src="../')
        .replace(/src="(?!https?:|\.\.\/)/g, 'src="../../') // other repo files,
    })
  }
  return out
}

import { readFileSync } from "node:fs"
import { resolve } from "node:path"

// README sections the site does not show: the solution pages cover them, in plainer words.
// "links" is the un-numbered address table at the top of the README, not a guide page.
const SKIP = ["links", "what", "features", "roadmap"]

// The set-up and developer pages are the root README, one page per numbered section, so the manual
// is written once. A section starts at `<a id="slug"></a>` followed by `## `.
export function sections(docsDir = process.cwd()) {
  const parts = readFileSync(resolve(docsDir, "../README.md"), "utf8").split(
    /^<a id="([\w-]+)"><\/a>\n+(?=## )/m
  )
  const out: { slug: string; title: string; content: string }[] = []
  for (let i = 1; i < parts.length; i += 2) {
    if (SKIP.includes(parts[i])) continue
    const body = parts[i + 1]
    out.push({
      slug: parts[i],
      title: body.match(/^## \S+ \d+\. (.+)$/m)![1],
      content: body
        .replace(/^## \S+ \d+\. /m, "# ")
        .replace(/^#(#+ )/gm, "$1") // sub-headings move up one level
        .replace(/^(#+ )[^\w\s`"'(]+\s+/gm, "$1") // headings without the README's emoji
        .replace(/src="docs\//g, 'src="../')
        .replace(/src="(?!https?:|\.\.\/)/g, 'src="../../'), // other repo files
    })
  }
  return out
}

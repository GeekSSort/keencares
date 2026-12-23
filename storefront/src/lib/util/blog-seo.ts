/** A title without the brand tail some posts carry ("... | KeenCares"): the site's title template adds the brand once. */
export const stripBrand = (title: string) => title.replace(/\s*[|\u2013\u2014-]\s*Keen\s?Cares\s*$/i, "").trim()

/**
 * A plain sentence or two from a post's Markdown, for a search-result description when the editor left none: headings, pictures, tables,
 * code and link addresses are dropped and the first paragraph with real words is used, cut at a word boundary.
 */
export function plainSnippet(markdown: string | null | undefined, max = 155): string {
  const paragraphs = (markdown ?? "")
    .replace(/```[\s\S]*?```/g, " ")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p && !/^(#{1,6}\s|!\[|\||---|\*\*\*|>\s*$)/.test(p))
    .map((p) =>
      p
        .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
        .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/<[^>]+>/g, " ")
        .replace(/^[>\-*+\s]+/gm, "")
        .replace(/[*_`~]/g, "")
        .replace(/\s+/g, " ")
        .trim(),
    )
  const first = paragraphs.find((p) => p.length >= 60) ?? paragraphs.find((p) => p.length >= 20) ?? ""
  return first.length > max ? first.slice(0, max - 1).replace(/\s+\S*$/, "") + "\u2026" : first
}

/** The description for a post: the editor's own, then the excerpt, then the start of the text. */
export const postDescription = (p: { seo_description?: string | null; excerpt?: string | null; content?: string | null }) =>
  (p.seo_description || p.excerpt || plainSnippet(p.content)).trim() || undefined

const count = (s: string, re: RegExp) => (s.match(re) ?? []).length

/**
 * The language of a post for the markup: the editor's choice, or Bangla when most of its letters are Bangla (a Bangla post saved as English).
 * One Bangla phrase is not enough: an English article with "(শীতে ত্বকের যত্ন)" in its title is an English page. Link addresses are not counted.
 */
export const postLanguage = (p: { lang?: string | null; title: string; content?: string | null }) => {
  const text = `${p.title} ${p.content ?? ""}`.replace(/\]\([^)]*\)/g, "]").replace(/https?:\/\/\S+/g, " ")
  return p.lang === "bn" || count(text, /[\u0980-\u09FF]/g) > count(text, /[a-z]/gi) ? "bn-BD" : "en"
}

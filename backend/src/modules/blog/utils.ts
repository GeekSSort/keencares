// Web-address friendly slug. Keeps Bangla letters so Bangla titles still get readable URLs.
export const slugify = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFC")
    .replace(/[^\p{L}\p{M}\p{N}\s-]/gu, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 90) || "post"

export const readingMinutes = (markdown: string) =>
  Math.max(1, Math.round((markdown || "").split(/\s+/).filter(Boolean).length / 200))

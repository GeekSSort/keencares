/**
 * The web address of a new category made from its name: lower case, a-z and 0-9 with single dashes ("Vitamins & Minerals" becomes
 * "vitamins-minerals"). A name with no Latin letters (Bangla only) has nothing to build from, so `fallback` is used.
 */
export function handleFor(name: string, fallback: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "")
  return slug || fallback
}

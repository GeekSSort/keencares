/** True when the request asks for Markdown before HTML (Accept: text/markdown, or text/markdown listed ahead of text/html). */
export const wantsMarkdown = (accept: string | null | undefined) => {
  const a = (accept || "").toLowerCase()
  const md = a.indexOf("text/markdown")
  if (md < 0) return false
  const html = a.indexOf("text/html")
  return html < 0 || md < html
}

/** Pages an agent may read as Markdown: public pages only (the bag, checkout, account and order pages stay HTML). */
export const markdownEligible = (pathname: string, privatePaths: readonly string[]) =>
  !pathname.startsWith("/md") &&
  !pathname.startsWith("/mcp") &&
  !privatePaths.filter((p) => p.startsWith("/") && !p.includes("*")).some((p) => pathname === p || pathname.startsWith(`${p}/`))

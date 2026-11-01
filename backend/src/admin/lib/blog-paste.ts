/**
 * Cleans HTML copied from Google Docs, Word or a web page before the editor takes it in. Needs a browser (DOMParser).
 *  - headings are ranked so the highest becomes H2 and the next H3 (the article page already shows the title as the main heading)
 *  - a short line that is all bold and has no full stop, which is how many people make a heading in a document, becomes a heading
 *  - a table with no header row (Google Docs has none) gets one: its first row
 *  - pictures are dropped unless they are already on the shop's own storage: pictures in a document are private links or
 *    embedded data that stop working, so they must be added with the Image button
 */
export type PasteReport = { html: string; boldHeadings: number; droppedImages: number }

const isBoldNode = (el: Element | null, stop: Element): boolean => {
  for (let n: Element | null = el; n && n !== stop; n = n.parentElement) {
    const fw = (n as HTMLElement).style?.fontWeight
    if (fw) return fw === "bold" || fw === "bolder" || Number(fw) >= 600
    if (n.tagName === "B" || n.tagName === "STRONG") return true
  }
  return false
}

const onlyBold = (p: Element): boolean => {
  const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
  let any = false
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent?.trim()) continue
    any = true
    if (!isBoldNode(n.parentElement, p.parentElement ?? p)) return false
  }
  return any
}

export function tidyPastedHtml(html: string, keepImageHost = ""): PasteReport {
  const doc = new DOMParser().parseFromString(html, "text/html")
  doc.querySelectorAll("meta,style,script,link,title").forEach((e) => e.remove())

  let droppedImages = 0
  doc.querySelectorAll("img").forEach((img) => {
    const src = img.getAttribute("src") ?? ""
    if (keepImageHost && src.startsWith(keepImageHost)) return
    img.remove()
    droppedImages++
  })

  // headings: rank the levels that are there
  const heads = [...doc.querySelectorAll("h1,h2,h3,h4,h5,h6")]
  const ranked = [...new Set(heads.map((h) => Number(h.tagName[1])))].sort((a, b) => a - b)
  for (const h of heads) {
    const to = ranked.indexOf(Number(h.tagName[1])) === 0 ? "h2" : "h3"
    const n = doc.createElement(to)
    n.innerHTML = h.innerHTML
    h.replaceWith(n)
  }

  // tables: Markdown needs a header row, so the first row becomes it
  doc.querySelectorAll("table").forEach((t) => {
    if (t.querySelector("th")) return
    t.querySelector("tr")?.querySelectorAll("td").forEach((td) => {
      const th = doc.createElement("th")
      th.innerHTML = td.innerHTML
      td.replaceWith(th)
    })
  })

  // all-bold short lines that stand alone become headings (H3 when the text already has H2s)
  const level = heads.length ? "h3" : "h2"
  let boldHeadings = 0
  doc.querySelectorAll("p").forEach((p) => {
    if (p.closest("li,td,th,blockquote")) return
    const text = (p.textContent ?? "").replace(/\s+/g, " ").trim()
    if (text.length < 3 || text.length > 100 || /[।.!;,:：]$/.test(text) || !onlyBold(p)) return
    const n = doc.createElement(level)
    n.textContent = text
    p.replaceWith(n)
    boldHeadings++
  })

  return { html: doc.body.innerHTML, boldHeadings, droppedImages }
}

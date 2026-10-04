/** Minimal Code 128 (set B) barcode as an SVG string — scannable by courier/warehouse scanners. */
const PATTERNS = [
  "212222","222122","222221","121223","121322","131222","122213","122312","132212","221213","221312","231212","112232","122132","122231","113222","123122","123221","223211","221132","221231","213212","223112","312131","311222","321122","321221","312212","322112","322211","212123","212321","232121","111323","131123","131321","112313","132113","132311","211313","231113","231311","112133","112331","132131","113123","113321","133121","313121","211331","231131","213113","213311","213131","311123","311321","331121","312113","312311","332111","314111","221411","431111","111224","111422","121124","121421","141122","141221","112214","112412","122114","122411","142112","142211","241211","221114","413111","241112","134111","111242","121142","121241","114212","124112","124211","411212","421112","421211","212141","214121","412121","111143","111341","131141","114113","114311","411113","411311","113141","114131","311141","411131","211412","211214","211232","2331112",
]
const START_B = 104
const STOP = 106

export function code128Svg(text: string, opts: { height?: number; module?: number; showText?: boolean } = {}) {
  const h = opts.height ?? 56
  const m = opts.module ?? 2
  const chars = Array.from(String(text)).map((c) => Math.max(0, Math.min(94, c.charCodeAt(0) - 32)))
  let sum = START_B
  chars.forEach((v, i) => (sum += v * (i + 1)))
  const codes = [START_B, ...chars, sum % 103, STOP]
  let x = 10 * m // quiet zone
  const bars: string[] = []
  for (const code of codes) {
    const p = PATTERNS[code]
    for (let i = 0; i < p.length; i++) {
      const w = Number(p[i]) * m
      if (i % 2 === 0) bars.push(`<rect x="${x}" y="0" width="${w}" height="${h}"/>`)
      x += w
    }
  }
  const width = x + 10 * m
  const label = opts.showText === false ? "" : `<text x="${width / 2}" y="${h + 16}" text-anchor="middle" font-family="monospace" font-size="14" font-weight="700">${escapeHtml(text)}</text>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${h + (label ? 20 : 0)}" width="${width}" height="${h + (label ? 20 : 0)}" role="img" aria-label="Barcode ${escapeHtml(text)}"><g fill="#000">${bars.join("")}</g>${label}</svg>`
}

export const escapeHtml = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)

// no type package is installed for qrcode; only its matrix builder is used
const { create: qrCreate } = require("qrcode") as { create: (text: string, opts?: { errorCorrectionLevel?: string }) => { modules: { size: number; get(row: number, col: number): number } } }

/** QR code as an SVG string, for scanners and phone cameras. `size` is the printed width in px. */
export function qrSvg(text: string, size = 96) {
  const { modules } = qrCreate(String(text), { errorCorrectionLevel: "M" })
  const n = modules.size
  const quiet = 4
  let path = ""
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (modules.get(r, c)) path += `M${c + quiet} ${r + quiet}h1v1h-1z`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + quiet * 2} ${n + quiet * 2}" width="${size}" height="${size}" shape-rendering="crispEdges" role="img" aria-label="QR code ${escapeHtml(text)}"><path fill="#000" d="${path}"/></svg>`
}

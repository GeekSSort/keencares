import { timeoutSignal } from "./http-timeout"

/**
 * The desktop app's downloads, for Shop settings > Till computers. A `desktop-v<version>` tag builds the app and
 * uploads it to the shop's downloads bucket on Cloudflare R2 (keencares-downloads, served at DOWNLOADS;
 * .github/workflows/desktop.yml). The installers keep one name across versions (desktop/package.json,
 * artifactName) and the update feeds the installed apps read (`latest.yml` for Windows, `latest-mac.yml` for a Mac)
 * say which version is there and how big each file is. Nothing about the shop is sent anywhere.
 */
export const DOWNLOADS = (process.env.KC_DESKTOP_DOWNLOADS || "https://downloads.keencares.com/desktop").replace(/\/+$/, "")
export const INSTALLER = { windows: "KeenCares-Setup.exe", mac: "KeenCares-Mac.dmg" } as const
export type DesktopOs = keyof typeof INSTALLER
const KEEP_MS = 5 * 60_000

export type DesktopFile = { url: string; size: number }
export type DesktopRelease = { version: string; published_at: string | null; windows: DesktopFile | null; mac: DesktopFile | null }
export type Feed = { version: string; releaseDate: string | null; files: { url: string; size: number }[] }

const unquote = (v: string) => v.trim().replace(/^['"]|['"]$/g, "")

/** electron-builder's update feed (a small, fixed shape of YAML) -> its version, date and files. Pure. */
export function parseFeed(text: unknown): Feed | null {
  if (typeof text !== "string") return null
  const version = text.match(/^version:\s*(.+)$/m)
  if (!version || !/^\d+\.\d+\.\d+/.test(unquote(version[1]))) return null
  const files: Feed["files"] = []
  for (const m of text.matchAll(/^\s+-\s+url:\s*(.+)$\n(?:^\s{4,}\S.*$\n?)*?^\s{4,}size:\s*(\d+)/gm)) files.push({ url: unquote(m[1]), size: Number(m[2]) })
  const date = text.match(/^releaseDate:\s*(.+)$/m)
  return { version: unquote(version[1]), releaseDate: date ? unquote(date[1]) : null, files }
}

const newer = (a: string, b: string) => {
  const x = a.split(".").map(Number), y = b.split(".").map(Number)
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0)
  return false
}

/** The two feeds -> what the admin shows. Only a file named in its feed is offered (a plain name, no path). Pure. */
export function releaseFrom(windows: Feed | null, mac: Feed | null, base = DOWNLOADS): DesktopRelease | null {
  const pick = (feed: Feed | null, os: DesktopOs): DesktopFile | null => {
    const f = feed?.files.find((x) => x.url === INSTALLER[os])
    return f ? { url: `${base}/${encodeURIComponent(f.url)}`, size: f.size } : null
  }
  const win = pick(windows, "windows"), dmg = pick(mac, "mac")
  if (!win && !dmg) return null
  const top = [windows, mac].filter((f): f is Feed => !!f).reduce((a, b) => (newer(b.version, a.version) ? b : a))
  return { version: top.version, published_at: top.releaseDate, windows: win, mac: dmg }
}

let kept: { at: number; value: DesktopRelease | null } | null = null

/** The newest release, read from the downloads address at most every 5 minutes. Unreachable: what was known before. */
export async function latestDesktopRelease(): Promise<{ release: DesktopRelease | null; error?: string; downloads: string }> {
  if (kept && Date.now() - kept.at < KEEP_MS) return { release: kept.value, downloads: DOWNLOADS }
  const feed = async (name: string): Promise<Feed | null> => {
    const r = await fetch(`${DOWNLOADS}/${name}`, { cache: "no-store", signal: timeoutSignal(8000) })
    if (r.status === 404 || r.status === 403) return null // not published yet (R2 says 403 or 404 for a missing file)
    if (!r.ok) throw new Error(`The downloads address said ${r.status}`)
    return parseFeed(await r.text())
  }
  try {
    const [windows, mac] = await Promise.all([feed("latest.yml"), feed("latest-mac.yml")])
    const value = releaseFrom(windows, mac)
    kept = { at: Date.now(), value }
    return { release: value, downloads: DOWNLOADS }
  } catch (e) {
    return { release: kept?.value ?? null, error: (e as Error).message || "The downloads address could not be reached", downloads: DOWNLOADS }
  }
}

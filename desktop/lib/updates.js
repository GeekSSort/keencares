// New versions install themselves (SortPi's updates.mjs, simpler): the app looks for one 20 seconds after it opens
// and every 30 minutes, downloads it quietly, and installs it when the app closes, or when the cashier presses
// "Restart now" on the bar the till shows. Never in the middle of a sale: the till refuses the restart while the
// bag has something in it. Releases are read from the shop's own downloads address, a Cloudflare R2 bucket
// (https://downloads.keencares.com/desktop/latest.yml; package.json, build.publish; .github/workflows/desktop.yml).
const FIRST = 20_000
const EVERY = 30 * 60_000

function createUpdates({ autoUpdater, app, log, tell }) {
  let state = { phase: "idle", version: null, percent: 0, error: null } // idle | checking | downloading | ready | error | latest

  const set = (next) => { state = { ...state, ...next }; tell(state) }
  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true
  autoUpdater.allowDowngrade = false
  autoUpdater.logger = { info: (m) => log("[update] " + m), warn: (m) => log("[update] " + m), error: (m) => log("[update] " + m), debug: () => {} }
  autoUpdater.on("checking-for-update", () => set({ phase: "checking", error: null }))
  autoUpdater.on("update-not-available", () => set({ phase: "latest" }))
  autoUpdater.on("update-available", (i) => set({ phase: "downloading", version: i.version, percent: 0 }))
  autoUpdater.on("download-progress", (p) => set({ phase: "downloading", percent: Math.round(p.percent || 0) }))
  autoUpdater.on("update-downloaded", (i) => set({ phase: "ready", version: i.version, percent: 100 }))
  autoUpdater.on("error", (e) => set({ phase: "error", error: String(e?.message || e).split("\n")[0].slice(0, 200) }))

  const check = () => {
    if (!app.isPackaged) return set({ phase: "latest", error: null }) // a developer's copy has nothing to update from
    return autoUpdater.checkForUpdates().catch((e) => set({ phase: "error", error: String(e?.message || e).slice(0, 200) }))
  }
  const start = () => { setTimeout(check, FIRST); setInterval(check, EVERY) }
  /** Installs the downloaded version now. The caller has checked that no sale is open. */
  const restart = () => { if (state.phase === "ready") autoUpdater.quitAndInstall(false, true) }
  return { start, check, restart, state: () => state }
}

module.exports = { createUpdates }

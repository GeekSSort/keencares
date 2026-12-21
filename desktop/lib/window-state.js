// The window opens where it was closed, at the size it had (SortPi's window-state.mjs). A screen that is gone
// (a second monitor unplugged) never leaves the window off-screen: it is pulled back onto a screen that exists.

/** Pure: saved bounds clamped onto one of `areas` (each { x, y, width, height }), or null to use the default. */
function placeOnScreen(saved, areas, min = { width: 900, height: 600 }) {
  if (!saved || ![saved.x, saved.y, saved.width, saved.height].every(Number.isFinite) || !areas.length) return null
  const overlap = (a) => Math.max(0, Math.min(saved.x + saved.width, a.x + a.width) - Math.max(saved.x, a.x)) * Math.max(0, Math.min(saved.y + saved.height, a.y + a.height) - Math.max(saved.y, a.y))
  const area = areas.reduce((best, a) => (overlap(a) > overlap(best) ? a : best), areas[0])
  const width = Math.min(Math.max(saved.width, min.width), area.width)
  const height = Math.min(Math.max(saved.height, min.height), area.height)
  if (overlap(area) === 0) return { x: Math.round(area.x + (area.width - width) / 2), y: Math.round(area.y + (area.height - height) / 2), width, height }
  const x = Math.min(Math.max(saved.x, area.x), area.x + area.width - width)
  const y = Math.min(Math.max(saved.y, area.y), area.y + area.height - height)
  return { x, y, width, height }
}

/** Remembers `win`'s place in `store` under `key`, 300 ms after it stops moving. */
function remember(win, store, key = "window") {
  let later = null
  const save = () => {
    if (win.isDestroyed() || win.isFullScreen() || win.isMinimized()) return
    store.set(key, { ...win.getNormalBounds(), maximized: win.isMaximized() })
  }
  const soon = () => { clearTimeout(later); later = setTimeout(save, 300) }
  win.on("resize", soon)
  win.on("move", soon)
  win.on("maximize", save)
  win.on("unmaximize", save)
  win.on("close", save)
}

module.exports = { placeOnScreen, remember }

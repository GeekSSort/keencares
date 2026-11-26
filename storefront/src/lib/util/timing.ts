/**
 * Optional timing for a page's data calls. Set `KC_TIMING=1` in the storefront's environment and each wrapped call writes one line to
 * the server log (`[timing] home trending 142 ms`), so a slow page can be traced to the call that makes it slow. Off by default: with the
 * variable unset `timed()` hands the promise back untouched, so it costs nothing.
 */
const ON = process.env.KC_TIMING === "1"

export function timed<T>(label: string, work: Promise<T>): Promise<T> {
  if (!ON) return work
  const start = performance.now()
  return work.finally(() => console.info(`[timing] ${label} ${Math.round(performance.now() - start)} ms`))
}

/** a stopwatch for a whole page: `const lap = stopwatch("home"); ...; lap("data ready")` */
export function stopwatch(page: string) {
  const start = performance.now()
  return (what: string) => {
    if (ON) console.info(`[timing] ${page} ${what} at ${Math.round(performance.now() - start)} ms`)
  }
}

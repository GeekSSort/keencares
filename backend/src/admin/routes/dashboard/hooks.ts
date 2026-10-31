import { useEffect, useRef, useState } from "react"

export function useMedia(query: string) {
  const [on, setOn] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const u = () => setOn(mq.matches)
    u()
    mq.addEventListener("change", u)
    return () => mq.removeEventListener("change", u)
  }, [query])
  return on
}
export function useMounted() {
  const [on, setOn] = useState(false)
  useEffect(() => { const id = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(id) }, [])
  return on
}
/** Counts up from 0 to `target` once (and again when the figure changes), unless the person prefers less motion. */
export function useCountUp(target: number, still: boolean, ms = 1100) {
  const [v, setV] = useState(still ? target : 0)
  const from = useRef(0)
  useEffect(() => {
    if (still) return setV(target)
    let raf = 0
    const t0 = performance.now(), start = from.current
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / ms)
      const val = start + (target - start) * (1 - Math.pow(1 - p, 4))
      setV(val)
      from.current = val
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, still, ms])
  return v
}

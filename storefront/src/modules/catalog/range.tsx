"use client"

/**
 * A two-handle price slider: two range inputs laid over one track, so each handle works with touch, mouse and the arrow keys.
 * `look` picks the Figma style: the sidebar's thin blue track, or the phone sheet's navy one with bigger handles.
 */
export default function PriceRange({
  max,
  value,
  onChange,
  look,
  labels,
}: {
  max: number
  value: [number, number]
  onChange: (v: [number, number]) => void
  look: "side" | "sheet"
  labels: [string, string]
}) {
  const [lo, hi] = value
  const step = max > 5000 ? 100 : 50
  const pct = (n: number) => (n / max) * 100
  const sheet = look === "sheet"
  const thumb = sheet
    ? "[&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[color:var(--cat-ink)] [&::-moz-range-thumb]:h-6 [&::-moz-range-thumb]:w-6 [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-[color:var(--cat-ink)] [&::-webkit-slider-thumb]:shadow-[0_2px_6px_rgba(10,38,69,0.25)]"
    : "[&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[color:var(--cat-link)] [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-[color:var(--cat-link)]"
  const input = `pointer-events-none absolute inset-0 h-full w-full appearance-none bg-transparent focus-visible:outline-none [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-solid [&::-webkit-slider-thumb]:bg-white [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:cursor-pointer [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-solid [&::-moz-range-thumb]:bg-white focus-visible:[&::-webkit-slider-thumb]:ring-4 focus-visible:[&::-webkit-slider-thumb]:ring-[color:var(--cat-accent)] ${thumb}`

  return (
    <div className={`relative ${sheet ? "h-7" : "h-6"}`}>
      <span className={`absolute inset-x-1 top-1/2 h-1 -translate-y-1/2 rounded-full ${sheet ? "bg-[color:var(--cat-line)]" : "bg-[color:var(--cat-line)]"}`} />
      <span
        className={`absolute top-1/2 h-1 -translate-y-1/2 rounded-full ${sheet ? "bg-[color:var(--cat-ink)]" : "bg-[color:var(--cat-link)]"}`}
        style={{ left: `calc(${pct(lo)}% + 4px)`, right: `calc(${100 - pct(hi)}% + 4px)` }}
      />
      <input type="range" min={0} max={max} step={step} value={lo} aria-label={labels[0]} onChange={(e) => onChange([Math.min(Number(e.target.value), hi - step), hi])} className={input} />
      <input type="range" min={0} max={max} step={step} value={hi} aria-label={labels[1]} onChange={(e) => onChange([lo, Math.max(Number(e.target.value), lo + step)])} className={input} />
    </div>
  )
}

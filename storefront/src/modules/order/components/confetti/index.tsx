/** Pure-CSS confetti burst behind the "thank you" heading (hidden for reduced motion). */
const COLOURS = ["#D4F53C", "#FF7EB0", "#8FD3FF", "#FFC93C", "#FFFFFF", "#7C4DFF"]

export default function Confetti() {
  const bits = Array.from({ length: 36 }, (_, i) => {
    const left = (i * 37) % 100
    const delay = (i % 9) * 0.12
    const dur = 2.4 + ((i * 13) % 10) / 6
    const size = 6 + ((i * 7) % 8)
    const rot = (i * 47) % 360
    return { left, delay, dur, size, rot, colour: COLOURS[i % COLOURS.length], round: i % 3 === 0 }
  })
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden">
      {bits.map((b, i) => (
        <span
          key={i}
          className="absolute top-[-20px] block animate-[kc-confetti_var(--d)_ease-in_var(--dl)_forwards] opacity-0"
          style={{
            left: `${b.left}%`,
            width: b.size,
            height: b.round ? b.size : b.size * 0.45,
            background: b.colour,
            borderRadius: b.round ? 999 : 2,
            transform: `rotate(${b.rot}deg)`,
            ["--d" as any]: `${b.dur}s`,
            ["--dl" as any]: `${b.delay}s`,
          }}
        />
      ))}
    </div>
  )
}

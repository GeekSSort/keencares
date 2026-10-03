// Small cartoon characters drawn in the four brand colours. They loop gently (bob, blink, wave, drive) through the
// .kc-toon rules in globals.css and stand still when the visitor prefers reduced motion. Decorative: always aria-hidden.
// Outlines use currentColor so they flip with the theme; faces and fills are fixed.
const INK = "#10201A"
const GREEN = "#00873F"
const LIME = "#BDEB3B"

/** Capsule mascot. `happy` waves; `confused` shrugs under a question mark (empty and not-found states). */
export function Mascot({ mood = "happy", className = "" }: { mood?: "happy" | "confused"; className?: string }) {
  const line = { stroke: "currentColor", strokeWidth: 6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" }
  return (
    <svg viewBox="0 0 200 230" aria-hidden className={`kc-toon text-blk-ink ${className}`}>
      <ellipse className="t-shadow" cx="100" cy="216" rx="46" ry="8" fill="currentColor" opacity="0.15" />
      <g className="t-bob">
        <path d="M84 178v24M116 178v24M74 204h14M112 204h14" {...line} />
        <path d={mood === "happy" ? "M62 112q-22 10-18 32" : "M62 116q-22-2-26-22"} {...line} />
        <g className={mood === "happy" ? "t-wave" : ""}>
          <path d={mood === "happy" ? "M138 108q22-12 26-36" : "M138 116q22-2 26-22"} {...line} />
          {mood === "happy" && <circle cx="164" cy="70" r="7" fill="#fff" stroke="currentColor" strokeWidth="5" />}
        </g>
        <rect x="60" y="28" width="80" height="156" rx="40" fill={GREEN} stroke="currentColor" strokeWidth="6" />
        <path d="M60 106V68a40 40 0 0 1 80 0v38z" fill={LIME} stroke="currentColor" strokeWidth="6" strokeLinejoin="round" />
        <path d="M76 62q4-16 18-20" stroke="#fff" strokeWidth="6" strokeLinecap="round" fill="none" />
        <g className="t-blink" fill={INK}>
          <circle cx="86" cy="80" r="6" />
          <circle cx="114" cy="80" r="6" />
        </g>
        <path d={mood === "happy" ? "M86 91q14 14 28 0" : "M88 98q7-6 14 0t14 0"} stroke={INK} strokeWidth="5" strokeLinecap="round" fill="none" />
        {mood === "confused" && (
          <text x="150" y="44" fontSize="44" fontWeight="900" fill={GREEN} stroke="currentColor" strokeWidth="2" className="t-wobble">?</text>
        )}
      </g>
    </svg>
  )
}

/** Delivery van on the move: wheels spin, the road runs underneath, little puffs trail behind. `road={false}` when it drives on an existing line (the navbar border). */
export function DeliveryVan({ className = "", road = true }: { className?: string; road?: boolean }) {
  const wheel = (cx: number) => (
    <g className="t-spin">
      <circle cx={cx} cy="118" r="16" fill="#fff" stroke="currentColor" strokeWidth="6" />
      <path d={`M${cx} 107v22M${cx - 11} 118h22`} stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </g>
  )
  return (
    <svg viewBox={road ? "0 0 280 150" : "0 30 280 106"} aria-hidden className={`kc-toon text-blk-ink ${className}`}>
      {road && (
        <>
          <path d="M0 136h280" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          <g className="t-road">
            <path d="M10 146h24M70 146h24M130 146h24M190 146h24M250 146h24M310 146h24" stroke="currentColor" strokeWidth="4" strokeLinecap="round" opacity="0.5" />
          </g>
        </>
      )}
      <circle className="t-puff" cx="34" cy="112" r="7" fill="currentColor" opacity="0.25" />
      <circle className="t-puff [animation-delay:0.45s]" cx="34" cy="112" r="5" fill="currentColor" opacity="0.25" />
      <g className="t-rumble">
        <rect x="40" y="44" width="130" height="72" rx="10" fill={LIME} stroke="currentColor" strokeWidth="6" />
        <path d="M92 80h26M105 67v26" stroke={GREEN} strokeWidth="9" strokeLinecap="round" />
        <path d="M170 64h38l26 26v26h-64z" fill={GREEN} stroke="currentColor" strokeWidth="6" strokeLinejoin="round" />
        <path d="M182 74h22l14 16h-36z" fill="#fff" stroke="currentColor" strokeWidth="4" strokeLinejoin="round" />
        <circle cx="231" cy="103" r="4" fill="#fff" />
      </g>
      {wheel(84)}
      {wheel(200)}
    </svg>
  )
}

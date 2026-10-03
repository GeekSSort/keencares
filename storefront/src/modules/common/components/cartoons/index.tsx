// Small cartoon characters drawn in the four brand colours. They loop gently (bob, blink, wave, drive) through the
// .kc-toon rules in globals.css and stand still when the visitor prefers reduced motion. Decorative: always aria-hidden.
// Outlines use currentColor so they flip with the theme; faces and fills are fixed.
const INK = "#10201A"
const GREEN = "#00873F"
const LIME = "#BDEB3B"

type Mood = "happy" | "confused" | "carry"
const LINE = { stroke: "currentColor", strokeWidth: 6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" }

/**
 * The capsule character itself (200x210 box, feet at y=204), for use inside any scene.
 * The body bobs but the feet stay on the ground. `arm` names the animation on the raised arm (default: a wave when happy);
 * `holding` is drawn in that arm's group, so whatever it carries moves with the hand. `cap` gives it a rider's cap.
 */
function Buddy({ mood = "happy", top = LIME, bottom = GREEN, cap = false, arm, holding }: { mood?: Mood; top?: string; bottom?: string; cap?: boolean; arm?: string; holding?: React.ReactNode }) {
  return (
    <g>
      <path d="M84 176v26M116 176v26M74 204h14M112 204h14" {...LINE} />
      <g className="t-bob">
        {mood !== "carry" && <path d={mood === "happy" ? "M62 112q-22 10-18 32" : "M62 116q-22-2-26-22"} {...LINE} />}
        <g className={arm ?? (mood === "happy" ? "t-wave" : "")}>
          <path d={mood === "happy" ? "M138 108q22-12 26-36" : mood === "carry" ? "M138 122q18 8 34 2" : "M138 116q22-2 26-22"} {...LINE} />
          {mood === "happy" && <circle cx="164" cy="70" r="7" fill="#fff" stroke="currentColor" strokeWidth="5" />}
          {holding}
        </g>
        <rect x="60" y="28" width="80" height="156" rx="40" fill={bottom} stroke="currentColor" strokeWidth="6" />
        <path d="M60 106V68a40 40 0 0 1 80 0v38z" fill={top} stroke="currentColor" strokeWidth="6" strokeLinejoin="round" />
        <path d="M76 62q4-16 18-20" stroke="#fff" strokeWidth="6" strokeLinecap="round" fill="none" />
        {cap && <path d="M62 60a38 38 0 0 1 76 0h22" fill={INK} stroke="currentColor" strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" />}
        <g className="t-blink" fill={INK}>
          <circle cx="86" cy="80" r="6" />
          <circle cx="114" cy="80" r="6" />
        </g>
        <path d={mood === "confused" ? "M88 98q7-6 14 0t14 0" : "M86 91q14 14 28 0"} stroke={INK} strokeWidth="5" strokeLinecap="round" fill="none" />
        {mood === "confused" && (
          <text x="150" y="44" fontSize="44" fontWeight="900" fill={GREEN} stroke="currentColor" strokeWidth="2" className="t-wobble">?</text>
        )}
      </g>
    </g>
  )
}

/** Capsule mascot. `happy` waves; `confused` shrugs under a question mark (empty and not-found states). */
export function Mascot({ mood = "happy", className = "" }: { mood?: "happy" | "confused"; className?: string }) {
  return (
    <svg viewBox="0 0 200 230" aria-hidden className={`kc-toon text-blk-ink ${className}`}>
      <ellipse className="t-shadow" cx="100" cy="216" rx="46" ry="8" fill="currentColor" opacity="0.15" />
      <Buddy mood={mood} />
    </svg>
  )
}

const bottle = (x: number, y: number, fill: string) => (
  <g>
    <rect x={x} y={y} width="22" height="34" rx="6" fill={fill} stroke="currentColor" strokeWidth="4" />
    <rect x={x + 5} y={y - 8} width="12" height="9" rx="2" fill="#fff" stroke="currentColor" strokeWidth="4" />
  </g>
)

/** Step 1 of the order story: a bottle leaves the shelf and drops into the open box, over and over. */
export function PackingScene({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 214" aria-hidden className={`kc-toon text-blk-ink ${className}`}>
      {/* shelf */}
      <path d="M14 26v186M132 26v186M14 84h118M14 150h118M14 26h118" {...LINE} strokeWidth="5" />
      {bottle(26, 44, LIME)}
      {bottle(60, 44, "#fff")}
      {bottle(26, 110, GREEN)}
      {bottle(60, 110, LIME)}
      {bottle(94, 110, "#fff")}
      {/* the picker */}
      <g transform="translate(118 62) scale(0.72)">
        <Buddy arm="t-reach" />
      </g>
      {/* the bottle being packed */}
      <g className="t-pick">{bottle(94, 44, GREEN)}</g>
      {/* open box */}
      <path d="M232 150l-16-22M298 150l16-22" {...LINE} strokeWidth="5" />
      <rect x="232" y="150" width="66" height="58" rx="4" fill="#fff" stroke="currentColor" strokeWidth="5" />
      <path d="M258 150v58M272 150v58" stroke={LIME} strokeWidth="10" />
      <rect x="232" y="150" width="66" height="58" rx="4" fill="none" stroke="currentColor" strokeWidth="5" />
      <path d="M0 212h320" {...LINE} strokeWidth="4" />
    </svg>
  )
}

/** Step 3 of the order story: the rider holds the parcel out, the customer at the door reaches for it, a heart pops. */
export function HandoverScene({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 214" aria-hidden className={`kc-toon text-blk-ink ${className}`}>
      {/* door */}
      <rect x="222" y="34" width="84" height="178" rx="6" fill={GREEN} stroke="currentColor" strokeWidth="5" />
      <rect x="236" y="50" width="56" height="60" rx="4" fill="none" stroke="#fff" strokeWidth="4" opacity="0.7" />
      <circle cx="238" cy="130" r="5" fill={LIME} stroke="currentColor" strokeWidth="3" />
      {/* customer at the door, reaching for the parcel */}
      <g transform="translate(300 62) scale(-0.72 0.72)">
        <Buddy mood="carry" top="#fff" bottom={LIME} />
      </g>
      {/* rider: the parcel sits in the hand, so arm and parcel move out together */}
      <g transform="translate(6 62) scale(0.72)">
        <Buddy
          mood="carry"
          cap
          arm="t-give"
          holding={
            <>
              <rect x="166" y="96" width="58" height="52" rx="5" fill="#fff" stroke="currentColor" strokeWidth="6" />
              <path d="M195 99v46" stroke={LIME} strokeWidth="12" />
            </>
          }
        />
      </g>
      <path className="t-heart" d="M160 78c-8-12-26-2-16 12l16 16 16-16c10-14-8-24-16-12z" fill={LIME} stroke="currentColor" strokeWidth="4" strokeLinejoin="round" />
      <path d="M0 212h320" {...LINE} strokeWidth="4" />
    </svg>
  )
}

/**
 * Delivery van. By default it is always on the move: wheels spin, the body rumbles, puffs trail behind.
 * `road={false}` when it drives on an existing line. `calm` drops the rumble and puffs and leaves the wheels to the
 * caller's own animation (`.t-wheel`), for a van that also parks, like the one in the order story.
 */
export function DeliveryVan({ className = "", road = true, calm = false }: { className?: string; road?: boolean; calm?: boolean }) {
  const wheel = (cx: number) => (
    <g className={calm ? "t-wheel" : "t-spin"}>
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
      {!calm && (
        <>
          <circle className="t-puff" cx="34" cy="112" r="7" fill="currentColor" opacity="0.25" />
          <circle className="t-puff [animation-delay:0.45s]" cx="34" cy="112" r="5" fill="currentColor" opacity="0.25" />
        </>
      )}
      <g className={calm ? "" : "t-rumble"}>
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

// Small line icons used across the KeenCares storefront (24px grid, 1.75 stroke)
type P = { className?: string; size?: number }
const base = (size = 22) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
})

export const BagIcon = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M5 8h14l-1 12H6L5 8Z" />
    <path d="M9 8V6a3 3 0 0 1 6 0v2" />
  </svg>
)
/** The cart in the header: a market basket (rim, tapered body, handle, two ribs). */
export const BasketIcon = ({ className, size }: P) => (
  <svg {...base(size)} strokeWidth={2} className={className}>
    <path d="M3 10h18" />
    <path d="m5 10 1.4 8.4A2 2 0 0 0 8.4 20h7.2a2 2 0 0 0 2-1.6L19 10" />
    <path d="M8.5 10 12 4l3.5 6" />
    <path d="M10 13.5v3M14 13.5v3" />
  </svg>
)
export const UserIcon = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
  </svg>
)
export const MenuIcon = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M4 7h16M4 12h16M4 17h10" />
  </svg>
)
export const CloseIcon = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
)
export const ShieldIcon = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M12 3 5 6v5c0 4.5 3 8.5 7 10 4-1.5 7-5.5 7-10V6l-7-3Z" />
    <path d="m9 12 2 2 4-4" />
  </svg>
)
export const CashIcon = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <rect x="3" y="6" width="18" height="12" rx="2" />
    <circle cx="12" cy="12" r="2.5" />
    <path d="M6 9v.01M18 15v.01" />
  </svg>
)
export const TruckIcon = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M3 6h11v10H3zM14 10h4l3 3v3h-7" />
    <circle cx="7" cy="18" r="1.8" />
    <circle cx="17" cy="18" r="1.8" />
  </svg>
)
export const ChatIcon = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M4 18.5V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H8l-4 3.5Z" />
    <path d="M8.5 9.5h7M8.5 12.5h4" />
  </svg>
)
export const ArrowIcon = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)

/*
 * Name-based access to the same family — use this instead of emoji.
 * Every glyph is drawn on the 24px grid with the shared 1.75 stroke.
 */
const PATHS = {
  truck: ["M3 6h11v10H3zM14 10h4l3 3v3h-7", "circle:7,18,1.8", "circle:17,18,1.8"],
  box: ["M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z", "M3.5 7.5 12 12l8.5-4.5M12 12v9"],
  cash: ["rect:3,6,18,12,2", "circle:12,12,2.5", "M6 9v.01M18 15v.01"],
  card: ["rect:3,5.5,18,13,2", "M3 10h18M7 15h3"],
  phone: ["M5 4h3.5l1.5 4-2 1.5a11 11 0 0 0 6.5 6.5l1.5-2 4 1.5V19a1.5 1.5 0 0 1-1.6 1.5A16.5 16.5 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4z"],
  mobile: ["rect:7,2.5,10,19,2", "M11 18h2"],
  pin: ["M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z", "circle:12,9,2.5"],
  chat: ["M4 18.5V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H8l-4 3.5Z", "M8.5 9.5h7M8.5 12.5h4"],
  mail: ["rect:3,5,18,14,2", "m3.5 6.5 8.5 6 8.5-6"],
  return: ["M9 14 4 9l5-5", "M4 9h10.5a5.5 5.5 0 0 1 0 11H11"],
  lock: ["rect:4.5,10.5,15,10,2", "M8 10.5V7a4 4 0 0 1 8 0v3.5"],
  bag: ["M5 8h14l-1 12H6L5 8Z", "M9 8V6a3 3 0 0 1 6 0v2"],
  gift: ["rect:3.5,8,17,4,1", "M5 12v8h14v-8M12 8v12", "M12 8S10.5 3.5 8 4.2 8.5 8 12 8zm0 0s1.5-4.5 4-3.8S15.5 8 12 8z"],
  home: ["M4 10.5 12 4l8 6.5V20h-5v-5.5h-6V20H4z"],
  user: ["circle:12,8,4", "M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"],
  receipt: ["M6 3h12v18l-2.5-1.5L13 21l-2.5-1.5L8 21l-2-1.2z", "M9 8h6M9 12h6M9 16h3"],
  check: ["m5 12.5 4.5 4.5L19 7.5"],
  x: ["M6 6l12 12M18 6 6 18"],
  camera: ["M4 8h3l1.5-2.5h7L17 8h3v11H4z", "circle:12,13,3.5"],
  pill: ["M10.5 20.5a5 5 0 0 1-7-7l6-6a5 5 0 0 1 7 7z", "m7 10 7 7"],
  help: ["circle:12,12,9", "M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17v.01"],
  alert: ["M12 4 2.5 20h19z", "M12 10v4.5M12 17.5v.01"],
  pencil: ["M15 4.5 19.5 9 8.5 20H4v-4.5z", "M13 6.5 17.5 11"],
  repeat: ["M17 3l3 3-3 3", "M20 6H8a4 4 0 0 0-4 4v1", "M7 21l-3-3 3-3", "M4 18h12a4 4 0 0 0 4-4v-1"],
  bolt: ["M13 3 5 13.5h6L10 21l8-10.5h-6z"],
  tag: ["M3.5 12.5V4h8.5l8.5 8.5-8.5 8.5z", "circle:8,8,1.5"],
  heart: ["M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20z"],
  file: ["M6 3h8l4 4v14H6z", "M14 3v4h4M9 12h6M9 16h6"],
  shield: ["M12 3 5 6v5c0 4.5 3 8.5 7 10 4-1.5 7-5.5 7-10V6l-7-3Z", "m9 12 2 2 4-4"],
  calendar: ["rect:3.5,5,17,15.5,2", "M3.5 10h17M8 3v4M16 3v4"],
  send: ["M21 3 3 10.5l7 3 3 7.5z", "M10 13.5 21 3"],
  thumb: ["M7 10.5v10H4v-10z", "M7 10.5 11 3c1.7 0 2.7 1.3 2.3 3L12.6 9H19a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.8 20H7"],
  flame: ["M12 21a6.5 6.5 0 0 1-6.5-6.5C5.5 10 9 8.5 9.5 4c3 1.5 4 4 3.5 6.5 1-.5 2-1.6 2.3-3 1.8 1.5 3.2 4 3.2 7A6.5 6.5 0 0 1 12 21z"],
  sparkle: ["M12 3.5 13.8 10 20.5 12l-6.7 2-1.8 6.5-1.8-6.5L3.5 12l6.7-2z"],
  play: ["circle:12,12,9", "m10 8.5 5.5 3.5-5.5 3.5z"],
  external: ["M14 4h6v6", "M20 4 11 13", "M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"],
  arrow: ["M5 12h14M13 6l6 6-6 6"],
  clock: ["circle:12,12,9", "M12 7.5V12l3 2"],
  back: ["M15 5 8 12l7 7"],
  forward: ["M9 5l7 7-7 7"],
  down: ["m6 9 6 6 6-6"],
  share: ["M12 15V3.5M7.5 8 12 3.5 16.5 8", "M5 12v7.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V12"],
  sliders: ["M4 7h9M17 7h3M4 17h3M11 17h9", "circle:15,7,2", "circle:9,17,2"],
  search: ["circle:11,11,6.5", "m16 16 4.5 4.5"],
  grid: ["rect:4,4,7,7,1.5", "rect:13,4,7,7,1.5", "rect:4,13,7,7,1.5", "rect:13,13,7,7,1.5"],
  plus: ["M12 5v14M5 12h14"],
  minus: ["M5 12h14"],
  moon: ["M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"],
  sun: ["circle:12,12,4", "M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"],
  logout: ["M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4", "M10 16l-4-4 4-4M6 12h10"],
  info: ["circle:12,12,9", "M12 11v5.5M12 7.5v.01"],
  sort: ["M7 4v16M3.5 16.5 7 20l3.5-3.5", "M17 20V4M13.5 7.5 17 4l3.5 3.5"],
  star: ["M12 3.5 14.6 9l5.9.6-4.4 4 1.3 5.9L12 16.5l-5.4 3 1.3-5.9-4.4-4 5.9-.6z"],
} as const

export type IconName = keyof typeof PATHS

const part = (d: string, k: number) => {
  if (d.startsWith("circle:")) {
    const [cx, cy, r] = d.slice(7).split(",").map(Number)
    return <circle key={k} cx={cx} cy={cy} r={r} />
  }
  if (d.startsWith("rect:")) {
    const [x, y, w, h, rx] = d.slice(5).split(",").map(Number)
    return <rect key={k} x={x} y={y} width={w} height={h} rx={rx} />
  }
  return <path key={k} d={d} />
}

export const Icon = ({ name, size, className, filled }: P & { name: IconName; filled?: boolean }) => (
  <svg {...base(size)} className={className} fill={filled ? "currentColor" : "none"}>
    {PATHS[name].map(part)}
  </svg>
)

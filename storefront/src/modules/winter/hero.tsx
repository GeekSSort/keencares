import { getT } from "@lib/i18n/server"
import { WINTER_TYPES, WinterType } from "@lib/util/winter"
import Breadcrumbs from "@modules/common/components/breadcrumbs"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Image from "next/image"
import Glyph from "./glyph"
import { DESKTOP_DOTS, DESKTOP_GLYPHS, PHONE_DOTS } from "./snow"

/** the hero's blue (Figma: #0E3A66 → #2F6FA8 → #8FCBEF) */
const SKY = "bg-[linear-gradient(105deg,#0e3a66_0%,#2f6fa8_58%,#8fcbef_100%)]"
const HERO_IMAGE = "/winter/hero-desktop.png"

/** The six chips under the title (Figma "Medical device categories" in the Winter Care frame); icons are the frame's own. */
const ICONS: Record<WinterType | "all", React.ReactNode> = {
  "body-lotions": (
    <>
      <path d="M6 1.33H10V3.33L11 5V14C11 14.37 10.7 14.67 10.33 14.67H5.67C5.3 14.67 5 14.37 5 14V5L6 3.33V1.33Z" strokeLinejoin="round" />
      <path d="M5.33 8H10.67" />
    </>
  ),
  creams: (
    <>
      <path d="M2.67 7.33H13.33V11.33C13.33 12.81 12.14 14 10.67 14H5.33C3.86 14 2.67 12.81 2.67 11.33V7.33Z" />
      <path d="M4 7.33V6C4 5.26 4.6 4.67 5.33 4.67H10.67C11.4 4.67 12 5.26 12 6V7.33M6.67 2.67H9.33" strokeLinecap="round" />
    </>
  ),
  baby: (
    <>
      <circle cx="8" cy="8.67" r="4.67" />
      <circle cx="6.33" cy="8" r=".67" fill="currentColor" stroke="none" />
      <circle cx="9.67" cy="8" r=".67" fill="currentColor" stroke="none" />
      <path d="M6.33 10.33C7.33 11 8.67 11 9.67 10.33M8 2C7 2 6.67 3.33 8 4" strokeLinecap="round" strokeWidth="1.2" />
    </>
  ),
  hair: <path d="M8 2C10 4.67 12 7 12 9.33C12 11.54 10.21 13.33 8 13.33C5.79 13.33 4 11.54 4 9.33C4 7 6 4.67 8 2Z" strokeLinejoin="round" />,
  bath: (
    <>
      <path d="M6 5.33H10C11.84 5.33 13.33 6.83 13.33 8.67V9.33C13.33 11.17 11.84 12.67 10 12.67H6C4.16 12.67 2.67 11.17 2.67 9.33V8.67C2.67 6.83 4.16 5.33 6 5.33Z" />
      <circle cx="6" cy="3" r="1" strokeWidth="1.07" />
      <circle cx="10" cy="2.33" r=".67" strokeWidth="1.07" />
    </>
  ),
  all: <Flake />,
}

function Flake() {
  return (
    <>
      <path d="M8 1.33V14.67M2.2 4.67L13.8 11.33M2.2 11.33L13.8 4.67" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M6.33 2.53L8 4.2L9.67 2.53M6.33 13.47L8 11.8L9.67 13.47M2.6 6.87L4.87 6.27L4.27 4M13.4 9.13L11.13 9.73L11.73 12M2.6 9.13L4.87 9.73L4.27 12M13.4 6.87L11.13 6.27L11.73 4" strokeWidth="1.6" strokeLinecap="round" />
    </>
  )
}

const Icon = ({ name, size = 16 }: { name: WinterType | "all"; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.33" aria-hidden className="shrink-0">
    {ICONS[name]}
  </svg>
)

/**
 * Falling snow. Every flake starts where the Figma frame put it (a negative delay of the same fraction of its fall), drops to
 * the bottom with a little sway and starts again; bigger flakes fall faster, as if nearer. With reduced motion asked for, the
 * flakes stay where the frame has them. Only this page uses it, so the keyframes live here.
 */
const SNOW_CSS = `
@keyframes kc-winter-fall {
  0% { transform: translate3d(0, 0, 0) rotate(0deg) }
  50% { transform: translate3d(var(--sway), calc(var(--fall) * .5), 0) rotate(90deg) }
  100% { transform: translate3d(0, var(--fall), 0) rotate(180deg) }
}
@keyframes kc-winter-drop { from { top: -40px } to { top: 100% } }
@keyframes kc-winter-sway {
  0%, 100% { transform: translateX(0) rotate(0deg) }
  50% { transform: translateX(var(--sway)) rotate(180deg) }
}
@media (prefers-reduced-motion: no-preference) {
  .kc-flake { top: -14px !important; animation: kc-winter-fall var(--dur) linear var(--delay) infinite; will-change: transform }
  .kc-drop { animation: kc-winter-drop var(--dur) linear var(--delay) infinite }
  .kc-drop-in { animation: kc-winter-sway calc(var(--dur) / 4) ease-in-out var(--delay) infinite; will-change: transform }
}`

/** the timing of flake `i` at `y`% down: [style vars] */
const fall = (i: number, y: number, size: number, base: number): React.CSSProperties => {
  const dur = base - Math.min(size, 7) * 0.6 + ((i * 37) % 7) * 0.7
  return { "--dur": `${dur.toFixed(1)}s`, "--delay": `-${((y / 100) * dur).toFixed(2)}s`, "--sway": `${(i % 2 ? 1 : -1) * (6 + ((i * 13) % 10))}px` } as React.CSSProperties
}

const Dots = ({ dots, scale = 1 }: { dots: number[][]; scale?: number }) => (
  <>
    {dots.map(([x, y, s, o, blur], i) => (
      <span
        key={i}
        aria-hidden
        className="kc-flake absolute rounded-full bg-white"
        style={{ left: `${x}%`, top: `${y}%`, width: s * scale, height: s * scale, opacity: o, filter: blur ? "blur(1px)" : undefined, ...fall(i, y, s, 12) }}
      />
    ))}
  </>
)

/** the white snow along the bottom edge (Figma "Snow drift") */
const Drift = () => (
    <svg viewBox="0 0 1084 34" preserveAspectRatio="none" aria-hidden className="absolute inset-x-0 bottom-0 h-[45px] w-full">
      <path d="M0 22C90 6 170 30 270 16C370 2 450 2 560 18C670 34 760 30 860 14C960 -2 1010 4 1084 18V34H0V22Z" fill="white" />
      <path d="M0 28C120 18 230 34 360 24C490 14 600 16 720 26C840 36 960 32 1084 24V34H0V28Z" fill="#EAF5FC" />
    </svg>
  )

/**
 * The winter page's hero, as the Figma frames: on computers a wide blue band with snowfall, the title, the sale badge, the six
 * kinds of winter care as chips and the products on the right; on phones a short band with the products in a rounded frame.
 * `sale` is the biggest saving on the page today (the badge is left out when nothing is on sale).
 */
export default async function WinterHero({ countryCode, sale }: { countryCode: string; sale: number }) {
  const t = await getT()
  const title = t("Winter Care", "শীতের যত্ন")
  const crumbs = [{ label: title }]
  const crumbLook = "font-medium [&_*]:!text-[#cfeafc] [&_ol]:!justify-start [&_a:hover]:!text-white"

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: SNOW_CSS }} />
      {/* phones (Figma "Winter hero (compact)", 390 x 150) */}
      <section className={`relative h-[150px] overflow-hidden text-white [--fall:180px] small:hidden ${SKY}`}>
        {/* the products fill the right side and fade into the sky, as on computers */}
        <span aria-hidden className="absolute inset-y-0 right-0 w-[58%] [mask-image:linear-gradient(to_right,transparent,black_30%)]">
          <Image src={HERO_IMAGE} alt="" fill sizes="230px" priority className="object-cover object-[68%_50%]" />
        </span>
        <Dots dots={PHONE_DOTS} />
        <div className="relative flex h-full items-start px-4 pt-4">
          <div className="min-w-0 pt-0.5">
            <Breadcrumbs countryCode={countryCode} items={crumbs} className={`!text-[12px] leading-[18px] ${crumbLook}`} />
            <h1 className="mt-0.5 text-[32px] font-bold leading-[32px]">{title}</h1>
            <p className="mt-1.5 max-w-[150px] text-[12px] leading-4 text-[#e6f4fd]">{t("Lotions, creams & hair care for the dry season.", "শুষ্ক মৌসুমের লোশন, ক্রিম ও হেয়ার কেয়ার।")}</p>
          </div>
        </div>
      </section>

      {/* computers (Figma "Winter Care hero", 1084 x 198 in the frame) */}
      <section className={`relative hidden min-h-[264px] overflow-hidden text-white [--fall:300px] small:block ${SKY}`}>
        <Dots dots={DESKTOP_DOTS} scale={1.33} />
        {DESKTOP_GLYPHS.filter(([x]) => x > 5).map(([x, y, s], i) => (
          <span key={i} aria-hidden className="kc-flake absolute" style={{ left: `${x}%`, top: `${y}%`, ...fall(i, y, 3, 22) }}>
            <Glyph size={Math.round(s * 1.33)} />
          </span>
        ))}
        {/* the products, faded into the sky on their left edge (Figma "Seamless winter artwork blend") */}
        <span aria-hidden className="absolute inset-y-0 right-0 w-[37.3%] [mask-image:linear-gradient(to_right,transparent,black_26%)]">
          <Image src={HERO_IMAGE} alt="" fill sizes="(max-width: 1440px) 38vw, 540px" priority className="object-cover object-center" />
        </span>
        <div className="content-container relative flex min-h-[264px] flex-col justify-center pb-10 pt-6">
          <Breadcrumbs countryCode={countryCode} items={crumbs} schema={false} className={`!text-[14px] ${crumbLook}`} />
          <p role="heading" aria-level={1} className="mt-1 text-[72px] font-bold leading-[80px] motion-safe:animate-kc-fade-up">{title}</p>
          <p className="text-[18px] leading-6 text-[#e6f4fd]">{t("Moisturisers, lotions, creams and hair care for the dry season.", "শুষ্ক মৌসুমের জন্য ময়েশ্চারাইজার, লোশন, ক্রিম ও হেয়ার কেয়ার।")}</p>
          <ul className="mt-6 flex max-w-[66%] flex-wrap gap-1.5">
            {WINTER_TYPES.map((x) => (
              <li key={x.key}>
                <LocalizedClientLink href={`/winter?type=${x.key}#catalog`} scroll={false} className="inline-flex h-11 items-center gap-2 rounded-full bg-[#f4faff] px-4 text-[14px] font-semibold text-[#0b2545] transition-transform hover:-translate-y-0.5">
                  <Icon name={x.key} size={20} />
                  {t(x.heroEn, x.heroBn)}
                </LocalizedClientLink>
              </li>
            ))}
            <li>
              <LocalizedClientLink href="/winter#catalog" scroll={false} className="inline-flex h-11 items-center gap-2 rounded-full bg-[#f4faff] px-4 text-[14px] font-semibold text-[#0b2545] transition-transform hover:-translate-y-0.5">
                <Icon name="all" size={20} />
                {t("View All", "সব দেখুন")}
              </LocalizedClientLink>
            </li>
          </ul>
        </div>
        {sale > 0 && (
          <p className="absolute left-[46%] top-6 inline-flex h-10 items-center gap-2 rounded-full border border-white/50 bg-white/[0.18] px-5 text-[14px] font-bold uppercase tracking-[0.06em] backdrop-blur-sm">
            <Glyph size={16} opacity={1} />
            {t(`Winter sale · up to ${sale}% off`, `শীতের অফার · ${sale}% পর্যন্ত ছাড়`)}
          </p>
        )}
        <Drift />
      </section>
    </>
  )
}

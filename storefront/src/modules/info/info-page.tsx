import Breadcrumbs from "@modules/common/components/breadcrumbs"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import React from "react"

export const INFO_PAGES = [
  { href: "/about", label: "About us", icon: "💚" },
  { href: "/contact", label: "Contact us", icon: "📞" },
  { href: "/faq", label: "FAQ", icon: "❓" },
  { href: "/delivery", label: "Delivery", icon: "🚚" },
  { href: "/returns", label: "Return & refund", icon: "↩️" },
  { href: "/terms", label: "Terms & conditions", icon: "📄" },
  { href: "/privacy", label: "Privacy policy", icon: "🔒" },
]

export type InfoSection = { id: string; title: string; body: React.ReactNode }

/**
 * Shared layout for About / Contact / FAQ / policies: colour hero, a Bangla summary,
 * the list of info pages (pills on phones, sticky list on desktop) and "On this page" links,
 * so nobody has to scroll a wall of text.
 */
export default function InfoPage({
  countryCode,
  current,
  kicker,
  title,
  intro,
  bangla,
  updated,
  bg = "bg-blk-lime",
  sections,
  children,
}: {
  countryCode: string
  current: string
  kicker: string
  title: string
  intro: React.ReactNode
  bangla?: React.ReactNode
  updated?: string
  bg?: string
  sections?: InfoSection[]
  children?: React.ReactNode
}) {
  return (
    <div className="pb-16">
      <section className={`relative overflow-hidden border-b-2 border-blk-ink ${bg}`}>
        <span className="absolute -right-12 -top-16 h-56 w-56 rounded-full bg-white/25 motion-safe:animate-kc-float" aria-hidden />
        <div className="content-container relative py-10 small:py-14">
          <Breadcrumbs countryCode={countryCode} items={[{ label: title }]} className="mb-5" />
          <p className="text-[14px] font-black uppercase tracking-[0.14em]">{kicker}</p>
          <h1 className="kc-shout mt-1 text-[56px] leading-[0.88] small:text-[104px]">{title}</h1>
          <div className="mt-4 max-w-2xl text-[17px] font-medium leading-relaxed small:text-[18px]">{intro}</div>
          {updated && <p className="mt-3 text-[13px] font-semibold opacity-70">Last updated: {updated}</p>}
        </div>
      </section>

      <div className="content-container grid grid-cols-[minmax(0,1fr)] gap-8 pt-8 small:grid-cols-[230px_minmax(0,1fr)] small:gap-12 small:pt-12">
        <nav aria-label="Help & policies" className="min-w-0 self-start small:sticky small:top-[160px]">
          <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] small:mx-0 small:flex-col small:overflow-visible small:px-0">
            {INFO_PAGES.map((p) => {
              const on = p.href === current
              return (
                <li key={p.href} className="shrink-0">
                  <LocalizedClientLink
                    href={p.href}
                    aria-current={on ? "page" : undefined}
                    className={`flex h-11 items-center gap-2 rounded-full border-2 px-4 text-[14px] font-bold transition-all duration-300 small:rounded-2xl ${on ? "border-blk-ink bg-blk-lime shadow-[3px_3px_0_#10201A]" : "border-transparent bg-blk-paper hover:border-blk-ink/30 small:bg-transparent"}`}
                  >
                    <span aria-hidden>{p.icon}</span>
                    {p.label}
                  </LocalizedClientLink>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="min-w-0">
          {bangla && (
            <div className="kc-bn mb-8 rounded-[24px] border-2 border-blk-ink bg-blk-paper p-5 text-[16px] leading-relaxed motion-safe:animate-kc-fade-up" lang="bn">
              <p className="mb-1 text-[13px] font-black uppercase tracking-[0.12em] text-blk-green">সংক্ষেপে (বাংলা)</p>
              {bangla}
            </div>
          )}

          {sections && sections.length > 2 && (
            <div className="mb-8 rounded-[24px] border-2 border-dashed border-blk-ink/25 p-5">
              <p className="mb-3 text-[13px] font-black uppercase tracking-[0.12em] text-blk-ink/60">On this page</p>
              <ol className="grid gap-x-6 gap-y-1.5 text-[15px] font-semibold medium:grid-cols-2">
                {sections.map((s, i) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="underline-offset-4 hover:text-blk-green hover:underline">
                      <span className="mr-2 text-blk-ink/40">{String(i + 1).padStart(2, "0")}</span>
                      {s.title}
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {children}

          {sections && (
            <div className="grid gap-4">
              {sections.map((s, i) => (
                <section
                  key={s.id}
                  id={s.id}
                  className="scroll-mt-[190px] rounded-[24px] border-2 border-blk-ink bg-white p-5 small:scroll-mt-[170px] small:p-7 motion-safe:animate-kc-fade-up"
                  style={{ animationDelay: `${Math.min(i, 6) * 60}ms` }}
                >
                  <h2 className="flex items-baseline gap-3 text-[22px] font-black leading-tight small:text-[26px]">
                    <span className="text-[15px] text-blk-green">{String(i + 1).padStart(2, "0")}</span>
                    {s.title}
                  </h2>
                  <div className="kc-prose-info mt-3 text-[16px] leading-relaxed text-blk-ink/85">{s.body}</div>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

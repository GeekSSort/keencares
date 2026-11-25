import { Lang } from "@lib/i18n"
import { getLang } from "@lib/i18n/server"
import Breadcrumbs from "@modules/common/components/breadcrumbs"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon, IconName } from "@modules/common/icons/kc-icons"
import React from "react"

export const INFO_PAGES: { href: string; label: Record<Lang, string>; icon: IconName }[] = [
  { href: "/about", label: { en: "About us", bn: "আমাদের সম্পর্কে" }, icon: "heart" },
  { href: "/contact", label: { en: "Contact us", bn: "যোগাযোগ" }, icon: "phone" },
  { href: "/faq", label: { en: "FAQ", bn: "সাধারণ প্রশ্ন" }, icon: "help" },
  { href: "/delivery", label: { en: "Delivery", bn: "ডেলিভারি" }, icon: "truck" },
  { href: "/returns", label: { en: "Return & refund", bn: "রিটার্ন ও রিফান্ড" }, icon: "return" },
  { href: "/terms", label: { en: "Terms & conditions", bn: "শর্তাবলি" }, icon: "file" },
  { href: "/privacy", label: { en: "Privacy policy", bn: "প্রাইভেসি পলিসি" }, icon: "lock" },
]

export type InfoSection = { id: string; title: string; body: React.ReactNode }

/**
 * Shared layout for About / Contact / FAQ / policies. Desktop: colour hero, the sticky list of
 * info pages and "On this page" links. Phones: reading mode — a large title and plain text sections.
 * `bangla` is a short Bangla summary for pages whose long text is English only (the policies):
 * it shows in Bangla mode only, so one language is on screen at a time.
 */
export default async function InfoPage({
  countryCode,
  current,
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
  title: string
  intro: React.ReactNode
  bangla?: React.ReactNode
  updated?: string
  bg?: string
  sections?: InfoSection[]
  children?: React.ReactNode
}) {
  const lang = await getLang()
  const t = (en: string, bn: string) => (lang === "bn" ? bn : en)
  return (
    <div className="pb-10 small:pb-16">
      {/* phones: reading mode — large title + intro; no banner, breadcrumbs or page pills (the top bar handles Back) */}
      <header className="px-4 pt-1 text-center xsmall:px-6 small:hidden">
        <h1 className={`kc-shout text-[48px] leading-[0.95] ${typeof title === "string" && /[ঀ-৿]/.test(title) ? "kc-bn" : ""}`}>{title}</h1>
        <div className="mt-3 text-[16px] leading-[1.5] text-blk-ink/75">{intro}</div>
        {updated && <p className="mt-2 text-[14px] text-blk-ink/70">{t("Last updated", "সর্বশেষ আপডেট")} {updated}</p>}
      </header>

      <section className={`relative hidden overflow-hidden border-b-2 border-blk-ink small:block ${bg}`}>
        <span className="absolute -right-12 -top-16 h-56 w-56 rounded-full bg-white/25" aria-hidden />
        <div className="content-container relative py-10 small:py-14">
          <Breadcrumbs countryCode={countryCode} items={[{ label: title, href: current }]} className="mb-5" />
          {/* not an <h1>: the phone title above is the page's one <h1>; this is the same title for wide screens */}
          <p role="heading" aria-level={1} className="kc-shout text-[56px] leading-[0.88] small:text-[96px]">{title}</p>
          <div className="mt-4 max-w-2xl text-[16px] font-medium leading-relaxed small:text-[18px]">{intro}</div>
          {updated && <p className="mt-3 text-[14px] font-semibold opacity-70">{t("Last updated", "সর্বশেষ আপডেট")}: {updated}</p>}
        </div>
      </section>

      <div className="content-container grid grid-cols-[minmax(0,1fr)] gap-8 pt-6 small:grid-cols-[230px_minmax(0,1fr)] small:gap-12 small:pt-12">
        <nav aria-label={t("Help & policies", "সাহায্য ও নিয়মাবলি")} className="hidden min-w-0 self-start small:sticky small:top-[160px] small:block">
          <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] small:mx-0 small:flex-col small:overflow-visible small:px-0">
            {INFO_PAGES.map((p) => {
              const on = p.href === current
              return (
                <li key={p.href} className="shrink-0">
                  <LocalizedClientLink
                    href={p.href}
                    aria-current={on ? "page" : undefined}
                    className={`flex h-11 items-center gap-2 rounded-full border-2 px-4 text-[14px] font-bold transition-all duration-300 small:rounded-2xl ${on ? "border-blk-ink bg-blk-lime shadow-[3px_3px_0_rgb(var(--kc-shadow))]" : "border-transparent bg-blk-paper hover:border-blk-ink/30 small:bg-transparent"}`}
                  >
                    <Icon name={p.icon} size={18} className="shrink-0" />
                    {p.label[lang]}
                  </LocalizedClientLink>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="min-w-0">
          {bangla && lang === "bn" && (
            <div className="mb-7 rounded-2xl bg-blk-paper p-4 text-[16px] leading-[1.7] small:mb-8 small:rounded-[24px] small:border-2 small:border-blk-ink small:p-5" lang="bn">
              <p className="mb-1 text-[16px] font-semibold text-blk-leaf small:font-bold">সংক্ষেপে</p>
              {bangla}
            </div>
          )}

          {/* computers only: on a phone each section below is a one-line row, which is already the list of what is on the page */}
          {sections && sections.length > 2 && (
            <div className="mb-8 hidden rounded-2xl border-2 border-dashed border-blk-ink/25 p-4 small:block small:rounded-[24px] small:p-5">
              <p className="mb-3 text-[16px] font-bold">{t("On this page", "এই পেজে আছে")}</p>
              <ul className="grid gap-x-6 text-[16px] font-semibold small:gap-y-1.5 medium:grid-cols-2">
                {sections.map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="flex min-h-[44px] items-center underline-offset-4 hover:text-blk-leaf hover:underline small:min-h-0">
                      {s.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {children}

          {sections && (
            <div className="grid gap-2 small:gap-4">
              {sections.map((s, i) => (
                // phones: a fold-out row per section (a hidden checkbox + label, so it needs no script and the first paint is right); the first
                // one starts open, and a link to #section opens its section (:target). Computers: the section is always open, as before.
                <section
                  key={s.id}
                  id={s.id}
                  className="scroll-mt-[72px] max-small:rounded-2xl max-small:bg-blk-paper small:scroll-mt-[170px] small:rounded-[24px] small:border-2 small:border-blk-ink small:bg-white small:p-7 [&:target>div]:block"
                >
                  <input id={`fold-${s.id}`} type="checkbox" defaultChecked={i === 0} className="peer sr-only small:hidden" aria-label={s.title} />
                  <h2 className="text-[20px] font-extrabold leading-tight tracking-[-0.01em] peer-checked:[&_span]:rotate-45 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-blk-leaf small:text-[28px] small:font-black small:tracking-normal">
                    <label
                      htmlFor={`fold-${s.id}`}
                      className="flex min-h-14 cursor-pointer items-center justify-between gap-3 px-4 small:pointer-events-none small:block small:min-h-0 small:cursor-auto small:px-0"
                    >
                      {s.title}
                      <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[22px] leading-none transition-transform duration-300 small:hidden">+</span>
                    </label>
                  </h2>
                  <div className="kc-prose-info hidden max-w-[68ch] px-4 pb-4 text-[16px] leading-[1.55] text-blk-ink/85 peer-checked:block small:mt-3 small:block small:px-0 small:pb-0 small:text-[16px] small:leading-relaxed">{s.body}</div>
                </section>
              ))}
            </div>
          )}

          {/* phones: the other help pages, at the end of the read */}
          <nav aria-label={t("More help", "আরও সাহায্য")} className="mt-10 small:hidden">
            <p className="mb-2 text-[16px] font-bold">{t("More help", "আরও সাহায্য")}</p>
            <ul className="overflow-hidden rounded-2xl bg-blk-paper [&>*+*]:border-t [&>*+*]:border-blk-ink/10">
              {INFO_PAGES.filter((p) => p.href !== current).map((p) => (
                <li key={p.href}>
                  <LocalizedClientLink href={p.href} className="flex min-h-[52px] items-center gap-3 px-4 text-[16px] active:bg-blk-ink/5">
                    <Icon name={p.icon} size={18} className="shrink-0 text-blk-leaf" />
                    <span className="flex-1">{p.label[lang]}</span>
                    <Icon name="forward" size={18} className="shrink-0 text-blk-ink/70" />
                  </LocalizedClientLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </div>
  )
}

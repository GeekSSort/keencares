"use client"

import { signout } from "@lib/data/customer"
import { ListGroup, ListRow } from "@modules/mobile/list"
import { useSwitchLang } from "@modules/layout/components/theme/lang-toggle"
import { useT } from "@lib/i18n/client"
import { useParams } from "next/navigation"
import { useTransition } from "react"

/** iOS switch (51 x 31). */
export function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-200 ${on ? "bg-blk-green" : "bg-blk-ink/15"}`}
    >
      <span
        className={`absolute left-[2px] top-[2px] h-[27px] w-[27px] rounded-full bg-[#fff] shadow-[0_2px_6px_rgba(0,0,0,0.2)] transition-transform duration-200 [transition-timing-function:cubic-bezier(0.32,0.72,0,1)] ${on ? "translate-x-[20px]" : ""}`}
      />
    </button>
  )
}

/** The language switch for the Account screens (the shop is light mode only, so there is no Appearance group any more). */
export function ThemeRows() {
  const t = useT()
  const { lang, pending, switchLang } = useSwitchLang()
  const toBn = lang === "en"

  return (
    <>
      {/* the language switch lives with the theme switches: both Account screens (signed in or not) show them */}
      <ListGroup title={t("Language", "ভাষা")}>
        <ListRow
          title={t("English", "বাংলা")}
          icon="chat"
          tint="bg-blk-lime text-blk-ink"
          trailing={
            <button
              type="button"
              onClick={switchLang}
              aria-busy={pending}
              lang={toBn ? "bn" : "en"}
              aria-label={toBn ? "বাংলায় দেখুন" : "Switch to English"}
              data-testid="lang-row-button"
              className={`flex h-9 shrink-0 items-center rounded-full border-2 border-blk-ink bg-white px-4 text-[14px] font-bold text-blk-ink transition-colors active:bg-blk-paper ${pending ? "opacity-60" : ""}`}
            >
              {toBn ? "বাংলা" : "English"}
            </button>
          }
        />
      </ListGroup>
    </>
  )
}

/** Help + Legal groups, shared by the signed-in and signed-out Account tab. */
export function HelpGroups() {
  const t = useT()
  return (
    <>
      <ListGroup title={t("Help", "সাহায্য")}>
        <ListRow title={t("Contact us", "যোগাযোগ")} icon="chat" tint="bg-blk-green text-white" href="/contact" />
        <ListRow title={t("FAQ", "সাধারণ প্রশ্ন")} icon="help" tint="bg-blk-lime text-blk-ink" href="/faq" />
        <ListRow title={t("Delivery", "ডেলিভারি")} icon="truck" tint="bg-blk-ink text-white" href="/delivery" />
        <ListRow title={t("Return & refund", "রিটার্ন ও রিফান্ড")} icon="return" tint="bg-blk-ink text-white" href="/returns" />
      </ListGroup>
      <ListGroup title={t("Legal", "নীতিমালা")}>
        <ListRow title={t("Terms & conditions", "শর্তাবলি")} icon="file" tint="bg-blk-ink/10 text-blk-ink" href="/terms" />
        <ListRow title={t("Privacy policy", "প্রাইভেসি পলিসি")} icon="lock" tint="bg-blk-ink/10 text-blk-ink" href="/privacy" />
      </ListGroup>
    </>
  )
}

export function SignOutRow() {
  const { countryCode } = useParams() as { countryCode: string }
  const [pending, start] = useTransition()
  const t = useT()
  return (
    <ListGroup>
      <ListRow
        title={pending ? t("Signing out…", "লগআউট হচ্ছে…") : t("Sign out", "লগআউট")}
        icon="logout"
        tint="bg-red-600 text-[#fff]"
        danger
        chevron={false}
        onClick={() => { if (!pending) start(() => signout(countryCode)) }}
      />
    </ListGroup>
  )
}

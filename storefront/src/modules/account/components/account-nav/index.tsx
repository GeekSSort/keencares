"use client"

import { signout } from "@lib/data/customer"
import { useT } from "@lib/i18n/client"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon, type IconName } from "@modules/common/icons/kc-icons"
import { useParams, usePathname } from "next/navigation"
import { useTransition } from "react"
import { publicPath } from "@lib/util/country-path"

const LINKS = [
  { href: "/account", en: "Overview", bn: "একনজরে", icon: "home" as IconName, testid: "overview-link" },
  { href: "/account/shelf", en: "Your shelf", bn: "আপনার শেলফ", icon: "pill" as IconName, testid: "shelf-link" },
  { href: "/account/loyalty", en: "Loyalty points", bn: "লয়ালটি পয়েন্ট", icon: "gift" as IconName, testid: "loyalty-link" },
  { href: "/account/orders", en: "Orders", bn: "অর্ডার", icon: "box" as IconName, testid: "orders-link" },
  { href: "/account/addresses", en: "Addresses", bn: "ঠিকানা", icon: "pin" as IconName, testid: "addresses-link" },
  { href: "/account/profile", en: "Profile", bn: "প্রোফাইল", icon: "user" as IconName, testid: "profile-link" },
]

/** Pills that scroll sideways on phones, a sticky list on desktop. */
const AccountNav = ({ customer: _customer }: { customer: HttpTypes.StoreCustomer | null }) => {
  const t = useT()
  const route = usePathname()
  const { countryCode } = useParams() as { countryCode: string }
  const [pending, start] = useTransition()
  const active = (href: string) => {
    const full = publicPath(countryCode, href)
    return href === "/account" ? route === full : route.startsWith(full)
  }
  return (
    <nav aria-label={t("Account", "অ্যাকাউন্ট")} className="hidden min-w-0 self-start small:sticky small:block small:top-[160px]" data-testid="account-nav">
      <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] small:mx-0 small:flex-col small:overflow-visible small:px-0">
        {LINKS.map((l) => (
          <li key={l.href} className="shrink-0">
            <LocalizedClientLink
              href={l.href}
              data-testid={l.testid}
              aria-current={active(l.href) ? "page" : undefined}
              className={`flex h-12 items-center gap-2.5 rounded-full border-2 px-4 text-[16px] font-bold transition-all duration-300 small:rounded-2xl ${active(l.href) ? "border-blk-ink bg-blk-lime shadow-[3px_3px_0_rgb(var(--kc-shadow))]" : "border-transparent bg-blk-paper hover:border-blk-ink/30 small:bg-transparent"}`}
            >
              <Icon name={l.icon} size={18} className="shrink-0" />
              {t(l.en, l.bn)}
            </LocalizedClientLink>
          </li>
        ))}
        <li className="shrink-0 small:mt-4">
          <button
            onClick={() => start(() => signout(countryCode))}
            disabled={pending}
            className="flex h-12 items-center gap-2.5 rounded-full border-2 border-transparent px-4 text-[16px] font-bold text-blk-ink/70 hover:text-red-700 small:rounded-2xl"
            data-testid="logout-button"
          >
            <Icon name="return" size={18} className="shrink-0" /> {pending ? t("Signing out…", "লগআউট হচ্ছে…") : t("Sign out", "লগআউট")}
          </button>
        </li>
      </ul>
    </nav>
  )
}

export default AccountNav

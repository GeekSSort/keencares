"use client"

import { signout } from "@lib/data/customer"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon, type IconName } from "@modules/common/icons/kc-icons"
import { useParams, usePathname } from "next/navigation"
import { useTransition } from "react"

const LINKS = [
  { href: "/account", label: "Overview", icon: "home" as IconName, testid: "overview-link" },
  { href: "/account/orders", label: "Orders", icon: "box" as IconName, testid: "orders-link" },
  { href: "/account/addresses", label: "Addresses", icon: "pin" as IconName, testid: "addresses-link" },
  { href: "/account/profile", label: "Profile", icon: "user" as IconName, testid: "profile-link" },
]

/** Pills that scroll sideways on phones, a sticky list on desktop. */
const AccountNav = ({ customer }: { customer: HttpTypes.StoreCustomer | null }) => {
  const route = usePathname()
  const { countryCode } = useParams() as { countryCode: string }
  const [pending, start] = useTransition()
  const active = (href: string) => {
    const full = `/${countryCode}${href}`
    return href === "/account" ? route === full : route.startsWith(full)
  }
  return (
    <nav aria-label="Account" className="hidden min-w-0 self-start small:sticky small:block small:top-[160px]" data-testid="account-nav">
      <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] small:mx-0 small:flex-col small:overflow-visible small:px-0">
        {LINKS.map((l) => (
          <li key={l.href} className="shrink-0">
            <LocalizedClientLink
              href={l.href}
              data-testid={l.testid}
              aria-current={active(l.href) ? "page" : undefined}
              className={`flex h-12 items-center gap-2.5 rounded-full border-2 px-4 text-[15px] font-bold transition-all duration-300 small:rounded-2xl ${active(l.href) ? "border-blk-ink bg-blk-lime shadow-[3px_3px_0_rgb(var(--kc-shadow))]" : "border-transparent bg-blk-paper hover:border-blk-ink/30 small:bg-transparent"}`}
            >
              <Icon name={l.icon} size={18} className="shrink-0" />
              {l.label}
            </LocalizedClientLink>
          </li>
        ))}
        <li className="shrink-0 small:mt-4">
          <button
            onClick={() => start(() => signout(countryCode))}
            disabled={pending}
            className="flex h-12 items-center gap-2.5 rounded-full border-2 border-transparent px-4 text-[15px] font-bold text-blk-ink/60 hover:text-red-700 small:rounded-2xl"
            data-testid="logout-button"
          >
            <Icon name="return" size={18} className="shrink-0" /> {pending ? "Signing out…" : "Sign out"}
          </button>
        </li>
      </ul>
    </nav>
  )
}

export default AccountNav

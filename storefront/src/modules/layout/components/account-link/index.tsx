import { retrieveCustomer } from "@lib/data/customer"
import { getT } from "@lib/i18n/server"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import SignInPopupLink from "@modules/account/components/sign-in-popup"
import { UserIcon } from "@modules/common/icons/kc-icons"
import { TrackIdentity } from "@modules/common/components/track-event"
import { adMatch } from "@lib/tracking/match"

const STYLE = "group hidden items-center gap-x-2 py-2 text-[16px] font-bold hover:text-blk-leaf small:flex medium:text-[18px]"

/**
 * The header's account link. Signed out: "Login/sign up" in words, which opens sign-in in a popup on the same page. Signed in: the
 * person's icon and first name, a link to the account. Own component so the header never waits for it.
 */
export default async function AccountLink() {
  const tr = await getT()
  const customer = await retrieveCustomer().catch(() => null)
  if (!customer) {
    return (
      <SignInPopupLink className={STYLE}>
        <span>{tr("Login/sign up", "লগইন/সাইন আপ")}</span>
      </SignInPopupLink>
    )
  }
  return (
    <LocalizedClientLink className={STYLE} href="/account" data-testid="nav-account-link">
      <TrackIdentity id={customer.id} user={adMatch({ email: customer.email, phone: customer.phone || (customer.metadata as any)?.kc_phone_unverified, name: [customer.first_name, customer.last_name].filter(Boolean).join(" "), customerId: customer.id })} />
      <span className="transition-transform duration-300 motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:scale-110">
        <UserIcon size={24} />
      </span>
      <span>{customer.first_name || tr("Account", "অ্যাকাউন্ট")}</span>
    </LocalizedClientLink>
  )
}

/** Shown while the account lookup is pending: the signed-out wording, same look. */
export function AccountLinkFallback({ label }: { label: string }) {
  return (
    <LocalizedClientLink className={STYLE} href="/account" data-testid="nav-account-link">
      <span>{label}</span>
    </LocalizedClientLink>
  )
}

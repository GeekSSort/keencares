import { getT } from "@lib/i18n/server"
import { HttpTypes } from "@medusajs/types"
import React from "react"
import { Icon } from "@modules/common/icons/kc-icons"
import AccountNav from "../components/account-nav"

const WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || ""

const AccountLayout = async ({ customer, children }: { customer: HttpTypes.StoreCustomer | null; children: React.ReactNode }) => {
  if (!customer) return <div data-testid="account-page" data-private data-clarity-mask="true" className="bg-blk-paper dark:bg-transparent small:bg-transparent">{children}</div>
  const t = await getT()
  const since = customer.created_at ? new Date(customer.created_at).getFullYear() : null
  return (
    // phones: a grouped iOS screen on paper; each page brings its own large title and the top bar handles Back
    <div data-testid="account-page" data-private data-clarity-mask="true" className="min-h-[70dvh] bg-blk-paper pb-10 pt-1 dark:bg-transparent small:min-h-0 small:bg-transparent small:pb-16 small:pt-0">
      <section className="relative hidden overflow-hidden border-b-2 border-blk-ink bg-blk-green text-white small:block">
        <span className="absolute -right-10 -top-12 h-44 w-44 rounded-full bg-blk-lime" aria-hidden />
        <div className="content-container relative py-8 small:py-12">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-blk-ink bg-blk-lime text-[28px] font-black text-blk-ink motion-safe:animate-kc-pop small:h-20 small:w-20">
              {customer.first_name?.[0]?.toUpperCase() || <Icon name="user" size={28} />}
            </span>
            <div>
              {/* not an <h1>: the phone top bar reads the page's own large title */}
              <p role="heading" aria-level={1} className="kc-shout text-[44px] leading-none small:text-[72px]">{t(`Hi, ${customer.first_name || "there"}!`, customer.first_name ? `হ্যালো, ${customer.first_name}!` : "হ্যালো!")}</p>
              <p className="mt-1 text-[14px] font-semibold text-white/80">
                {customer.phone || (!customer.email?.endsWith("@phone.invalid") ? customer.email : "")}
                {since ? t(` · Member since ${since}`, ` · ${since} সাল থেকে সদস্য`) : ""}
              </p>
            </div>
          </div>
        </div>
      </section>
      <div className="content-container grid grid-cols-[minmax(0,1fr)] gap-6 pt-0 small:grid-cols-[240px_minmax(0,1fr)] small:gap-10 small:pt-10">
        <AccountNav customer={customer} />
        <div className="min-w-0">{children}</div>
      </div>
      <div className="content-container mt-12 hidden small:block">
        <div className="flex flex-col items-start justify-between gap-4 rounded-[28px] border-2 border-blk-ink bg-blk-lime p-6 small:flex-row small:items-center">
          <div>
            <p className="text-[20px] font-black">{t("Need help with an order?", "অর্ডার নিয়ে সাহায্য লাগবে?")}</p>
            <p className="text-[16px]">{t("Our team replies on WhatsApp within the day.", "আমরা সেদিনই WhatsApp-এ উত্তর দিই।")}</p>
          </div>
          {WHATSAPP && (
            <a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer" className="inline-flex h-12 items-center rounded-full border-2 border-blk-ink bg-white px-5 font-black">{t("WhatsApp us", "WhatsApp করুন")}</a>
          )}
        </div>
      </div>
    </div>
  )
}

export default AccountLayout

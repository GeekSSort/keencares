"use client"

import { useShop } from "@modules/common/components/shop-details"
import { useLang, useT } from "@lib/i18n/client"
import { Icon } from "@modules/common/icons/kc-icons"
import { pillClass } from "@modules/common/components/pill"
import SoftCard from "@modules/common/components/soft-card"

/** "Need help choosing?": the way to talk to a person, always shown. */
export default function SupportTile({ className = "" }: { className?: string }) {
  const t = useT()
  const lang = useLang()
  // "9 AM – 9 PM, every day" reads "Available every day, 9 AM – 9 PM."
  const shop = useShop()
  const hours = shop.hours
  const everyDay = hours.match(/^(.+), every day$/i)
  return (
    <SoftCard tone="deep" aria-label={t("Talk to a person", "সরাসরি কথা বলুন")} className={`flex-col justify-center ${className}`}>
      <h2 className="fs-[38] font-bold leading-tight">{t("Need help choosing a product?", "কোন পণ্য নেবেন বুঝতে সাহায্য লাগবে?")}</h2>
      <p className="mt-2 fs-[22] text-white/90">
        {t(everyDay ? `Available every day, ${everyDay[1]}.` : `Available ${hours}.`, `${lang === "bn" ? shop.hoursBn : shop.hours} পাওয়া যায়।`)}
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <a href={`tel:${shop.phone}`} className={pillClass({ variant: "lime", size: "lg", className: "gap-3 transition-transform hover:-translate-y-0.5 active:translate-y-0.5" })}>
          <Icon name="phone" size={24} filled /> {shop.phoneDisplay}
        </a>
        {shop.whatsapp && (
          <a href={`https://wa.me/${shop.whatsapp}`} target="_blank" rel="noreferrer" className="inline-flex items-center rounded-full border-2 border-white/80 font-bold transition-colors hover:bg-white hover:text-blk-ink uh-[50] upx-[24] fs-[18]">
            WhatsApp
          </a>
        )}
      </div>
    </SoftCard>
  )
}

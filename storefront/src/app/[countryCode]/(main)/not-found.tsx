import { Metadata } from "next"
import { getT } from "@lib/i18n/server"

import { Mascot } from "@modules/common/components/cartoons"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

export const metadata: Metadata = {
  title: "404",
  description: "Something went wrong",
}

export default async function NotFound() {
  const t = await getT()
  return (
    <div className="flex min-h-[calc(100dvh-var(--kc-head)-80px)] flex-col items-center justify-center px-4 py-12 text-center">
      <Mascot mood="confused" className="h-44 w-auto small:h-56" />
      <h1 className="kc-shout mt-4 text-[44px] small:text-[72px]">{t("Page not found", "পেজটি পাওয়া যায়নি")}</h1>
      <p className="mt-2 max-w-md text-[16px] text-blk-ink/70 small:text-[16px]">{t("The page you tried to access does not exist.", "আপনি যে পেজটি খুঁজছেন সেটি নেই।")}</p>
      <LocalizedClientLink href="/" className="mt-7 inline-flex h-12 items-center justify-center rounded-full border-2 border-blk-ink bg-blk-ink px-6 font-bold text-white transition-transform hover:-translate-y-0.5 active:translate-y-0.5">
        {t("Go to frontpage", "হোম পেজে যান")}
      </LocalizedClientLink>
    </div>
  )
}

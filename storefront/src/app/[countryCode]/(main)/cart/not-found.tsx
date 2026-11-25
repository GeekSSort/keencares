import { getT } from "@lib/i18n/server"
import { Metadata } from "next"

import InteractiveLink from "@modules/common/components/interactive-link"

export const metadata: Metadata = {
  title: "404",
  description: "Something went wrong",
}

export default async function NotFound() {
  const t = await getT()
  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100dvh-64px)]">
      <h1 className="text-2xl-semi text-ui-fg-base">{t("Page not found", "পেজটি পাওয়া যায়নি")}</h1>
      <p className="text-small-regular text-ui-fg-base">
        {t("The cart you tried to access does not exist. Clear your cookies and try again.", "এই ব্যাগটি আর নেই। নতুন করে পণ্য যোগ করুন।")}
      </p>
      <InteractiveLink href="/">{t("Go to frontpage", "হোম পেজে যান")}</InteractiveLink>
    </div>
  )
}

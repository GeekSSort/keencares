import InteractiveLink from "@modules/common/components/interactive-link"
import { Metadata } from "next"
import { getT } from "@lib/i18n/server"

export const metadata: Metadata = {
  title: "404",
  description: "Something went wrong",
}

export default async function NotFound() {
  const t = await getT()
  return (
    <div className="flex flex-col gap-4 items-center justify-center min-h-[calc(100dvh-64px)]">
      <h1 className="text-2xl-semi text-ui-fg-base">{t("Page not found", "পেজটি পাওয়া যায়নি")}</h1>
      <p className="text-small-regular text-ui-fg-base">
        {t("The page you tried to access does not exist.", "আপনি যে পেজটি খুঁজছেন সেটি নেই।")}
      </p>
      <InteractiveLink href="/">{t("Go to frontpage", "হোম পেজে যান")}</InteractiveLink>
    </div>
  )
}

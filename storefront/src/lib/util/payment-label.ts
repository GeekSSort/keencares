import type { T } from "@lib/i18n"

/** "bKash & card" for the online payment providers a region has switched on; "" when it is cash on delivery only. */
export const onlinePaymentsLabel = (providers: { id: string }[] | null | undefined, t?: T) =>
  [
    (providers || []).some((p) => p.id.includes("bkash")) && (t ? t("bKash", "বিকাশ") : "bKash"),
    (providers || []).some((p) => p.id.includes("sslcommerz")) && (t ? t("card", "কার্ড") : "card"),
  ]
    .filter(Boolean)
    .join(t ? t(" & ", " ও ") : " & ")

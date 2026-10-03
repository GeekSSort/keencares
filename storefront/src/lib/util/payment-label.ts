/** "bKash & card" for the online payment providers a region has switched on; "" when it is cash on delivery only. */
export const onlinePaymentsLabel = (providers: { id: string }[] | null | undefined) =>
  [(providers || []).some((p) => p.id.includes("bkash")) && "bKash", (providers || []).some((p) => p.id.includes("sslcommerz")) && "card"]
    .filter(Boolean)
    .join(" & ")

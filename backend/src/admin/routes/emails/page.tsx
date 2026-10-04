import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Envelope } from "@medusajs/icons"
import { Container } from "@medusajs/ui"
import { useState } from "react"
import { PageHead, Pills } from "../../components/kc"

const TEMPLATES = [
  { key: "placed", label: "Order received" },
  { key: "shipped", label: "Shipped (tracking)" },
  { key: "delivered", label: "Delivered and review request" },
  { key: "welcome", label: "Welcome" },
] as const
const WIDTHS = [{ key: "desktop", label: "Desktop" }, { key: "phone", label: "Phone" }] as const

/** Preview of every customer e-mail, using your latest order. */
const EmailsPage = () => {
  const [t, setT] = useState<(typeof TEMPLATES)[number]["key"]>("placed")
  const [w, setW] = useState<"desktop" | "phone">("desktop")
  const src = `${import.meta.env.VITE_BACKEND_URL || ""}/admin/kc/email-preview?template=${t}`
  return (
    <Container className="divide-y p-0">
      <PageHead title="Customer e-mails" hint="These go out by themselves to customers who gave an e-mail address; everyone gets the SMS. This page only shows what they look like. If e-mails are not arriving, ask your developer to connect the shop e-mail account." />
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3">
        <Pills label="E-mail" tabs={TEMPLATES} value={t} onChange={setT} />
        <Pills label="Preview width" tabs={WIDTHS} value={w} onChange={setW} />
      </div>
      <div className="flex justify-center bg-ui-bg-subtle p-6">
        <iframe key={t + w} src={src} title="E-mail preview" className={`h-[900px] max-w-full rounded-lg border border-ui-border-base bg-white shadow-elevation-card-rest ${w === "desktop" ? "w-[680px]" : "w-[380px]"}`} />
      </div>
    </Container>
  )
}

export const config = defineRouteConfig({ label: "E-mails", icon: Envelope })
export default EmailsPage

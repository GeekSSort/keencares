import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Envelope } from "@medusajs/icons"
import { Container, Heading, Text } from "@medusajs/ui"
import { useState } from "react"

const TEMPLATES = [
  { key: "placed", label: "Order received" },
  { key: "shipped", label: "Shipped (tracking)" },
  { key: "delivered", label: "Delivered + review request" },
  { key: "welcome", label: "Welcome" },
]

/** Preview of every customer e-mail, using your latest order. */
const EmailsPage = () => {
  const [t, setT] = useState("placed")
  const [w, setW] = useState<"desktop" | "phone">("desktop")
  const src = `${import.meta.env.VITE_BACKEND_URL || ""}/admin/kc/email-preview?template=${t}`
  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h1">Customer e-mails</Heading>
        <Text size="small" className="text-ui-fg-subtle">Sent automatically to customers who gave an e-mail address (SMS goes to everyone). Set SMTP_HOST, SMTP_USER, SMTP_PASS and EMAIL_FROM on the server to switch sending on.</Text>
      </div>
      <div className="flex flex-wrap items-center gap-2 px-6 py-3">
        {TEMPLATES.map((x) => (
          <button key={x.key} onClick={() => setT(x.key)}
            className={`txt-compact-small-plus rounded-full px-3 py-1.5 transition-all ${t === x.key ? "bg-ui-button-inverted text-white shadow" : "bg-ui-bg-subtle text-ui-fg-subtle hover:bg-ui-bg-subtle-hover"}`}>{x.label}</button>
        ))}
        <span className="ml-auto flex gap-1">
          {(["desktop", "phone"] as const).map((v) => (
            <button key={v} onClick={() => setW(v)} className={`txt-compact-small rounded-md px-2 py-1 ${w === v ? "bg-ui-bg-base shadow-borders-base" : "text-ui-fg-muted"}`}>{v === "desktop" ? "🖥 Desktop" : "📱 Phone"}</button>
          ))}
        </span>
      </div>
      <div className="flex justify-center bg-ui-bg-subtle p-6">
        <iframe key={t + w} src={src} title="E-mail preview" className="h-[900px] rounded-lg border bg-white shadow-elevation-card-rest transition-all" style={{ width: w === "desktop" ? 680 : 380 }} />
      </div>
    </Container>
  )
}

export const config = defineRouteConfig({ label: "E-mails", icon: Envelope })
export default EmailsPage

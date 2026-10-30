import { defineRouteConfig } from "@medusajs/admin-sdk"
import { CheckCircle, Envelope, ExclamationCircle, ShoppingCart, Sparkles, TruckFast } from "@medusajs/icons"
import { Container } from "@medusajs/ui"
import { useState } from "react"
import { Pills } from "../../components/kc"
import { Callout, Hero, IconChip, TONE, type Tone } from "../../components/visual"

const TEMPLATES = [
  { key: "placed", label: "Order received", tone: "blue", icon: <ShoppingCart /> },
  { key: "shipped", label: "Shipped (tracking)", tone: "purple", icon: <TruckFast /> },
  { key: "delivered", label: "Delivered and review request", tone: "green", icon: <CheckCircle /> },
  { key: "welcome", label: "Welcome", tone: "orange", icon: <Sparkles /> },
] as const satisfies readonly { key: string; label: string; tone: Tone; icon: JSX.Element }[]
const WIDTHS = [{ key: "desktop", label: "Desktop" }, { key: "phone", label: "Phone" }] as const

/** Preview of every customer e-mail, using your latest order. */
const EmailsPage = () => {
  const [t, setT] = useState<(typeof TEMPLATES)[number]["key"]>("placed")
  const [w, setW] = useState<"desktop" | "phone">("desktop")
  const src = `${import.meta.env.VITE_BACKEND_URL || ""}/admin/kc/email-preview?template=${t}`
  return (
    <Container className="divide-y p-0">
      <Hero icon={<Envelope />} title="Customer e-mails" hint="These go out by themselves to customers who gave an e-mail address; everyone gets the SMS. This page only shows what they look like." />
      <div className="px-6 pb-2 max-md:px-4">
        <Callout tone="orange" icon={<ExclamationCircle />}>If e-mails are not arriving, ask your developer to connect the shop e-mail account.</Callout>
      </div>
      <div className="px-6 py-3 max-md:px-4">
        <div role="tablist" aria-label="E-mail" className="grid grid-cols-4 gap-3 max-md:flex max-md:snap-x max-md:overflow-x-auto max-md:pb-1 max-md:[scrollbar-width:none]">
          {TEMPLATES.map((m) => (
            <button key={m.key} type="button" role="tab" aria-selected={t === m.key} onClick={() => setT(m.key)}
              className={`flex min-w-0 items-center gap-3 rounded-2xl border p-3 text-left outline-none transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-elevation-card-hover focus-visible:shadow-borders-focus max-md:min-w-[190px] max-md:snap-start ${TONE[m.tone].box} ${t === m.key ? "ring-2 ring-ui-border-interactive" : ""}`}>
              <IconChip tone={m.tone} size={32}>{m.icon}</IconChip>
              <span className="txt-compact-small-plus text-ui-fg-base">{m.label}</span>
            </button>
          ))}
        </div>
        <div className="mt-3 flex justify-end"><Pills label="Preview width" tabs={WIDTHS} value={w} onChange={setW} /></div>
      </div>
      <div className="flex justify-center bg-ui-bg-subtle p-6">
        <iframe key={t + w} src={src} title="E-mail preview" className={`h-[900px] max-w-full rounded-lg border border-ui-border-base bg-white shadow-elevation-card-rest ${w === "desktop" ? "w-[680px]" : "w-[380px]"}`} />
      </div>
    </Container>
  )
}

export const config = defineRouteConfig({ label: "E-mails", icon: Envelope })
export default EmailsPage

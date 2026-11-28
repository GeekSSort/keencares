import { Container, Heading, Text, toast } from "@medusajs/ui"
import { useState } from "react"
import { Lang, saveLang, useLang } from "../../lib/lang"

const LANGS: { key: Lang; label: string }[] = [{ key: "en", label: "English" }, { key: "bn", label: "বাংলা" }]

/** Shop settings: the one language the shop's own screens (till, order desk, purchases...) are shown in. */
const ShopLanguage = () => {
  const lang = useLang()
  const [saving, setSaving] = useState(false)
  const choose = async (next: Lang) => {
    if (next === lang || saving) return
    setSaving(true)
    try { await saveLang(next); toast.success(next === "bn" ? "ভাষা এখন বাংলা" : "The screens are now in English") }
    catch (e: any) { toast.error("Language not changed", { description: e?.message }) }
    finally { setSaving(false) }
  }
  return (
    <Container className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
      <div className="min-w-0">
        <Heading level="h2">{lang === "bn" ? "অ্যাডমিনের ভাষা" : "Language of the shop screens"}</Heading>
        <Text size="small" className="mt-0.5 max-w-[65ch] text-ui-fg-subtle">{lang === "bn" ? "কাউন্টার, অর্ডার ডেস্ক, ক্রয়, খরচ আর ড্যাশবোর্ড সব লগইনে এই ভাষায় দেখাবে।" : "The till, order desk, purchases, expenses and dashboard are shown in this one language for every login."}</Text>
      </div>
      <div role="radiogroup" aria-label="Language" className="inline-flex gap-1 rounded-lg bg-ui-bg-subtle p-1">
        {LANGS.map((l) => (
          <button key={l.key} type="button" role="radio" aria-checked={lang === l.key} disabled={saving} onClick={() => choose(l.key)}
            className={`txt-compact-small-plus min-h-11 rounded-md px-5 py-1.5 outline-none transition-colors focus-visible:shadow-borders-focus ${lang === l.key ? "bg-ui-bg-base text-ui-fg-base shadow-elevation-card-rest" : "text-ui-fg-subtle hover:text-ui-fg-base"}`}>{l.label}</button>
        ))}
      </div>
    </Container>
  )
}

export default ShopLanguage

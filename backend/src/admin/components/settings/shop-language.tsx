import { CheckMini } from "@medusajs/icons"
import { Button, Container, Heading, Text, toast } from "@medusajs/ui"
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
      {/* the chosen one is a solid button with a tick: two pale boxes did not say which was on */}
      <div role="radiogroup" aria-label="Language" className="flex flex-wrap gap-2">
        {LANGS.map((l) => (
          <Button key={l.key} type="button" role="radio" aria-checked={lang === l.key} disabled={saving} onClick={() => choose(l.key)} variant={lang === l.key ? "primary" : "secondary"} className="min-h-11 px-5">
            {lang === l.key && <CheckMini />}{l.label}
          </Button>
        ))}
      </div>
    </Container>
  )
}

export default ShopLanguage

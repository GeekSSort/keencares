import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminProductCategory, DetailWidgetProps } from "@medusajs/framework/types"
import { Button, Container, Heading, Text, toast } from "@medusajs/ui"
import { useState } from "react"
import { T, useT } from "../lib/lang"
import { uploadImage } from "../lib/blog"
import { sdk } from "../lib/sdk"

/**
 * Product category page: the picture shown on the home page's "Shop by category" card. It is kept on the category as
 * `metadata.kc_image`. With no picture the card shows the category's product photos, as before.
 */
const CategoryImage = ({ data }: DetailWidgetProps<AdminProductCategory>) => {
  const t = useT()
  const [url, setUrl] = useState<string>(typeof data.metadata?.kc_image === "string" ? (data.metadata.kc_image as string) : "")
  const [busy, setBusy] = useState(false)

  // Medusa merges `metadata` and deletes a key that is sent as an empty string
  const save = async (next: string) => {
    setBusy(true)
    try {
      await sdk.admin.productCategory.update(data.id, { metadata: { kc_image: next } })
      setUrl(next)
      toast.success(next ? t("Category picture saved", "ক্যাটাগরির ছবি সেভ হয়েছে") : t("Category picture removed", "ক্যাটাগরির ছবি সরানো হয়েছে"))
    } catch (e: any) {
      toast.error(t("Not saved", "সেভ হয়নি"), { description: e.message })
    } finally {
      setBusy(false)
    }
  }

  const choose = async (file?: File) => {
    if (!file) return
    setBusy(true)
    try {
      await save(await uploadImage(file))
    } catch (e: any) {
      toast.error(t("Upload failed", "আপলোড হয়নি"), { description: e.message })
      setBusy(false)
    }
  }

  return (
    <Container className="space-y-4 px-6 py-4">
      <div>
        <Heading level="h2"><T en="Picture on the home page" bn="হোম পেজে দেখানো ছবি" /></Heading>
        <Text size="small" className="text-ui-fg-subtle">
          <T
            en="Shown on this category's card under “Shop by category”. A transparent PNG about 380 x 340 px works best. Without one, the card shows the category's product photos."
            bn="“ক্যাটাগরি দেখে কিনুন” অংশে এই ক্যাটাগরির কার্ডে দেখানো হবে। প্রায় 380 x 340 px-এর স্বচ্ছ PNG সবচেয়ে ভালো। ছবি না দিলে কার্ডে পণ্যের ছবি দেখাবে।"
          />
        </Text>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex h-[120px] w-[136px] items-center justify-center overflow-hidden rounded-lg bg-ui-bg-subtle">
          {url ? <img src={url} alt="" className="max-h-full max-w-full object-contain" /> : <Text size="xsmall" className="text-ui-fg-muted"><T en="No picture" bn="ছবি নেই" /></Text>}
        </div>
        <div className="flex gap-2">
          <label className={`inline-flex h-8 cursor-pointer items-center rounded-md bg-ui-button-neutral px-3 text-sm font-medium shadow-buttons-neutral hover:bg-ui-button-neutral-hover ${busy ? "pointer-events-none opacity-50" : ""}`}>
            {busy ? t("Working…", "অপেক্ষা করুন…") : url ? t("Change picture", "ছবি বদলান") : t("Choose a picture", "ছবি বেছে নিন")}
            <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => { choose(e.target.files?.[0]); e.target.value = "" }} />
          </label>
          {url && <Button variant="secondary" size="small" disabled={busy} onClick={() => save("")}><T en="Remove" bn="সরান" /></Button>}
        </div>
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "product_category.details.after" })
export default CategoryImage

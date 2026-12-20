import { Container, Heading, Text, toast } from "@medusajs/ui"
import { useState } from "react"
import { T, useT } from "../lib/lang"
import { sdk } from "../lib/sdk"
import { prepareCardPicture } from "../lib/card-picture"
import PicturePicker from "./picture-picker"

export type Key = "kc_image" | "kc_hero_image"
type Category = { id: string; metadata?: Record<string, unknown> | null }

/**
 * Saves (or, with "", removes) one of a category's pictures. Medusa REPLACES a category's `metadata` with what is sent (a product's it
 * merges): sending one picture alone removed the other. So what is there is read first and sent back with the one change.
 */
export async function saveCategoryPicture(id: string, key: Key, next: string) {
  const { product_category } = await sdk.admin.productCategory.retrieve(id, { fields: "id,metadata" })
  const metadata: Record<string, unknown> = { ...(product_category.metadata || {}) }
  if (next) metadata[key] = next
  else delete metadata[key]
  await sdk.admin.productCategory.update(id, { metadata })
}

/** The card picture is made ready like on the card board: backdrop cut, edges trimmed, sized. */
const readyCard = async (f: File) => (await prepareCardPicture(f)).file

/**
 * A category's two pictures, kept on its metadata:
 *   `kc_image`       the card under "Shop by category" on the home page (no picture: the card shows the category's product photos)
 *   `kc_hero_image`  this category's slide in the big home page banner (no picture: the slide draws its products on a circle itself)
 * Used by the Categories page and by Medusa's own category page.
 */
export default function CategoryPictures({ category, onSaved }: { category: Category; onSaved?: () => void }) {
  const t = useT()
  const read = (key: Key) => (typeof category.metadata?.[key] === "string" ? (category.metadata[key] as string) : "")
  const [urls, setUrls] = useState({ kc_image: read("kc_image"), kc_hero_image: read("kc_hero_image") })

  const save = (key: Key) => async (next: string) => {
    await saveCategoryPicture(category.id, key, next)
    setUrls((u) => ({ ...u, [key]: next }))
    toast.success(next ? t("Picture saved", "ছবি সেভ হয়েছে") : t("Picture removed", "ছবি সরানো হয়েছে"), { description: t("The shop shows it within a minute.", "দোকানে এক মিনিটের মধ্যে দেখা যাবে।") })
    onSaved?.()
  }

  return (
    <>
      <Container className="space-y-4 px-6 py-4">
        <div>
          <Heading level="h2"><T en="Picture on the home page" bn="হোম পেজে দেখানো ছবি" /></Heading>
          <Text size="small" className="text-ui-fg-subtle">
            <T
              en="Shown on this category's card under “Shop by category”. Any product photo works: a plain background is cut away and the picture is trimmed and sized for you (best: products on a white background). Without one, the card shows the category's product photos."
              bn="“ক্যাটাগরি দেখে কিনুন” অংশে এই ক্যাটাগরির কার্ডে দেখানো হবে। যেকোনো পণ্যের ছবি দিন: সাদা বা এক রঙের পটভূমি নিজে থেকেই কেটে, ছবি ছেঁটে মাপমতো করা হবে (সবচেয়ে ভালো: সাদা পটভূমিতে পণ্য)। ছবি না দিলে কার্ডে পণ্যের ছবি দেখাবে।"
            />
          </Text>
        </div>
        <PicturePicker url={urls.kc_image} onSave={save("kc_image")} prepare={readyCard} />
      </Container>
      <Container className="space-y-4 px-6 py-4">
        <div>
          <Heading level="h2"><T en="Picture in the big banner" bn="বড় ব্যানারে দেখানো ছবি" /></Heading>
          <Text size="small" className="text-ui-fg-subtle">
            <T
              en="This category's slide at the top of the home page. Make one finished picture with the products on a round circle, about 1040 x 1008 px, as a transparent PNG or WebP so it fits the slide's colour. Without one, the slide shows the category's own product photos on a circle."
              bn="হোম পেজের একদম ওপরের বড় ব্যানারে এই ক্যাটাগরির স্লাইডে দেখানো হবে। গোল বৃত্তের ওপর পণ্যগুলো সাজানো একটাই তৈরি ছবি দিন, প্রায় 1040 x 1008 px, স্বচ্ছ PNG বা WebP, যাতে স্লাইডের রঙের সাথে মেলে। ছবি না দিলে স্লাইডে ক্যাটাগরির নিজের পণ্যের ছবি বৃত্তের ওপর দেখাবে।"
            />
          </Text>
        </div>
        <PicturePicker url={urls.kc_hero_image} onSave={save("kc_hero_image")} wide />
      </Container>
    </>
  )
}

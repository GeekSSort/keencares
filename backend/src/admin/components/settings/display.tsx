import { Container, Heading, Switch, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { T, useT } from "../../lib/lang"
import PicturePicker from "../picture-picker"
import { sdk } from "../../lib/sdk"

type Display = { discount_pill: boolean; hero_image: string; photo_mark: boolean }

/** Shop settings: whether the round "% Off" sticker is drawn over product pictures (prices, sales and codes are never touched), and the picture of the home page's first slide. */
const DisplaySettings = () => {
  const qc = useQueryClient()
  const t = useT()
  const { data } = useQuery({ queryKey: ["kc-display"], queryFn: () => sdk.client.fetch<{ display: Display }>("/admin/kc/display") })
  const save = useMutation({
    mutationFn: (discount_pill: boolean) => sdk.client.fetch<{ display: Display }>("/admin/kc/display", { method: "POST", body: { discount_pill } }),
    onSuccess: (r) => {
      toast.success(r.display.discount_pill ? t('"% off" sticker is shown', '"% ছাড়" স্টিকার দেখানো হচ্ছে') : t('"% off" sticker is hidden', '"% ছাড়" স্টিকার লুকানো আছে'), { description: t("The shop picks it up within a minute.", "দোকানে এক মিনিটের মধ্যে বদলে যাবে।") })
      qc.invalidateQueries({ queryKey: ["kc-display"] })
    },
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: e.message }),
  })
  const savePicture = async (hero_image: string) => {
    await sdk.client.fetch<{ display: Display }>("/admin/kc/display", { method: "POST", body: { hero_image } })
    toast.success(hero_image ? t("Picture saved", "ছবি সেভ হয়েছে") : t("Picture removed", "ছবি সরানো হয়েছে"), { description: t("The shop picks it up within a minute.", "দোকানে এক মিনিটের মধ্যে বদলে যাবে।") })
    qc.invalidateQueries({ queryKey: ["kc-display"] })
  }
  const on = !!data?.display.discount_pill
  const saveMark = useMutation({
    mutationFn: (photo_mark: boolean) => sdk.client.fetch<{ display: Display }>("/admin/kc/display", { method: "POST", body: { photo_mark } }),
    onSuccess: (r) => {
      toast.success(r.display.photo_mark ? t("The logo is shown on product photos", "প্রোডাক্টের ছবিতে লোগো দেখানো হচ্ছে") : t("The logo is hidden on product photos", "প্রোডাক্টের ছবিতে লোগো লুকানো আছে"), { description: t("The shop picks it up within a minute.", "দোকানে এক মিনিটের মধ্যে বদলে যাবে।") })
      qc.invalidateQueries({ queryKey: ["kc-display"] })
    },
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: e.message }),
  })
  const mark = data ? data.display.photo_mark !== false : true
  return (
    <Container className="space-y-3 px-6 py-4">
      <Heading level="h2"><T en="Display" bn="দোকানে যা দেখা যাবে" /></Heading>
      <div className="flex items-start gap-4">
        <Switch id="d-pill" className="shrink-0" checked={on} disabled={!data || save.isPending} onCheckedChange={(v) => save.mutate(v)} />
        <div className="space-y-1">
          <label htmlFor="d-pill" className="txt-compact-medium cursor-pointer">
            <T en={'Show the "% off" sticker over products'} bn={'প্রোডাক্টের ছবির ওপর "% ছাড়" স্টিকার দেখান'} />
          </label>
          <Text size="small" className="text-ui-fg-subtle">
            <T
              en={'The round "% Off" sticker over a product\'s picture. Off by default. The new price and the crossed-out old price always show; prices, sales and discount codes are not changed, only the sticker.'}
              bn={'প্রোডাক্টের ছবির ওপরের গোল "% ছাড়" স্টিকার। শুরুতে বন্ধ। নতুন দাম আর কাটা পুরোনো দাম সব সময় দেখা যায়; দাম, সেল আর ডিসকাউন্ট কোড বদলায় না, শুধু স্টিকারটা।'}
            />
          </Text>
        </div>
      </div>
      <div className="flex items-start gap-4 border-t pt-4">
        <Switch id="d-mark" className="shrink-0" checked={mark} disabled={!data || saveMark.isPending} onCheckedChange={(v) => saveMark.mutate(v)} />
        <div className="space-y-1">
          <label htmlFor="d-mark" className="txt-compact-medium cursor-pointer">
            <T en="Show the KeenCares logo on product photos" bn="প্রোডাক্টের ছবিতে KeenCares লোগো দেখান" />
          </label>
          <Text size="small" className="text-ui-fg-subtle">
            <T
              en="A small logo in the bottom-left corner of every product photo on the website: product cards, category pages, the product page and ad pages. On by default. The photos you upload are not changed, so Google and Facebook product catalogues still get clean photos."
              bn="ওয়েবসাইটের প্রতিটি প্রোডাক্টের ছবির নিচে বাঁ কোণে ছোট একটি লোগো: প্রোডাক্ট কার্ড, ক্যাটাগরি পেজ, প্রোডাক্ট পেজ আর অ্যাড পেজে। শুরুতে চালু। আপলোড করা ছবি বদলায় না, তাই Google আর Facebook-এর প্রোডাক্ট ক্যাটালগে ছবি পরিষ্কারই যায়।"
            />
          </Text>
        </div>
      </div>
      <div className="space-y-2 border-t pt-4">
        <div>
          <Heading level="h3"><T en="First slide of the home banner" bn="হোম ব্যানারের প্রথম স্লাইডের ছবি" /></Heading>
          <Text size="small" className="text-ui-fg-subtle">
            <T
              en="The picture next to “Right product, right care”. One finished picture with the products on a round circle, about 1040 x 1008 px, as a transparent PNG or WebP. Without one, the slide shows the best sellers on a circle. The other slides are set on each category's page."
              bn="“সঠিক পণ্য, সঠিক যত্ন” লেখার পাশের ছবি। গোল বৃত্তের ওপর পণ্যগুলো সাজানো একটাই তৈরি ছবি, প্রায় 1040 x 1008 px, স্বচ্ছ PNG বা WebP। ছবি না দিলে স্লাইডে বেস্ট সেলার পণ্য বৃত্তের ওপর দেখাবে। অন্য স্লাইডের ছবি প্রতিটি ক্যাটাগরির পেজে দিন।"
            />
          </Text>
        </div>
        <PicturePicker url={data?.display.hero_image || ""} onSave={savePicture} wide />
      </div>
    </Container>
  )
}

export default DisplaySettings

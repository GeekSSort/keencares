import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Container, Heading, Switch, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { T, useT } from "../lib/lang"
import { sdk } from "../lib/sdk"

type Display = { discount_pill: boolean }

/** Settings > Store: whether the round "% Off" sticker is drawn over product pictures. Prices, sales and codes are never touched. */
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
  const on = !!data?.display.discount_pill
  return (
    <Container className="space-y-3 px-6 py-4">
      <Heading level="h2"><T en="Display" bn="দোকানে যা দেখা যাবে" /></Heading>
      <div className="flex items-start gap-4">
        <Switch id="d-pill" checked={on} disabled={!data || save.isPending} onCheckedChange={(v) => save.mutate(v)} />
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
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "store.details.after" })
export default DisplaySettings

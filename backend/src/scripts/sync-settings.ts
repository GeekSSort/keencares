/**
 * Keeps store settings in line with the environment. Safe to run on every deploy.
 *  - Payment methods on the Bangladesh region: cash on delivery + SSLCommerz / bKash when their keys are set
 *  - Free delivery above FREE_DELIVERY_OVER Taka (0 turns it off)
 *  - ৳-off discount codes and loyalty vouchers are tax-inclusive (take off exactly what they say)
 */
import { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { updateRegionsWorkflow, updateShippingOptionsWorkflow } from "@medusajs/medusa/core-flows"

export default async function syncSettings({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const regionService = container.resolve(Modules.REGION)
  const paymentService = container.resolve(Modules.PAYMENT)
  const fulfillment = container.resolve(Modules.FULFILLMENT)

  // ----- payment methods -----
  const [region] = await regionService.listRegions({ name: "Bangladesh" })
  if (!region) return logger.warn("No Bangladesh region yet: run setup-store first")
  // since Medusa 2.22.2 a provider whose keys are gone is kept in the table but disabled, and a region cannot take a disabled one
  const available = (await paymentService.listPaymentProviders({ is_enabled: true }, { take: 50 })).map((p) => p.id)
  const wanted = ["pp_system_default", "pp_sslcommerz_sslcommerz", "pp_bkash_bkash"].filter((id) => available.includes(id))
  await updateRegionsWorkflow(container).run({
    input: { selector: { id: region.id }, update: { payment_providers: wanted } },
  })
  logger.info(`Payment methods: ${wanted.join(", ")}`)

  // ----- free delivery threshold -----
  const threshold = Number(process.env.FREE_DELIVERY_OVER ?? 0)
  const options = await fulfillment.listShippingOptions({ name: ["Inside Dhaka", "Outside Dhaka"] }, { relations: ["prices"] } as any)
  const fee: Record<string, number> = {
    "Inside Dhaka": Number(process.env.INSIDE_DHAKA_FEE || 70),
    "Outside Dhaka": Number(process.env.OUTSIDE_DHAKA_FEE || 130),
  }
  for (const o of options) {
    const prices: any[] = [
      { currency_code: "bdt", amount: fee[o.name] },
      { region_id: region.id, amount: fee[o.name] },
    ]
    if (threshold > 0) {
      prices.push({
        currency_code: "bdt",
        amount: 0,
        rules: [{ attribute: "item_total", operator: "gte", value: threshold }],
      })
    }
    await updateShippingOptionsWorkflow(container).run({ input: [{ id: o.id, prices }] })
  }
  logger.info(threshold > 0 ? `Free delivery on orders from ৳${threshold}` : "Free delivery threshold off")

  // ----- ৳-off codes take off what they say -----
  // Codes and loyalty vouchers made before Oct 2026 were not tax-inclusive, so with VAT inside the prices a ৳100 code
  // took ৳115. Percentage codes come out the same either way and are left alone.
  const promotions = container.resolve(Modules.PROMOTION)
  const fixed = (await promotions.listPromotions({ is_tax_inclusive: false } as any, { relations: ["application_method"], take: 1000 }))
    .filter((p: any) => p.application_method?.type === "fixed")
  if (fixed.length) await promotions.updatePromotions(fixed.map((p) => ({ id: p.id, is_tax_inclusive: true })) as any)
  logger.info(`৳-off codes made tax-inclusive: ${fixed.length}`)
}

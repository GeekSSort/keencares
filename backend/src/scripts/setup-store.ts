/**
 * KeenCares one-time store setup (safe to run again — it skips what already exists).
 *
 *   yarn setup-store                                   (local)
 *   npx medusa exec ./src/scripts/setup-store.js       (production container)
 *
 * Creates: BDT currency, "Bangladesh" region, tax region, Dhaka warehouse,
 * delivery options (Inside Dhaka / Outside Dhaka), Cash on Delivery
 * (Medusa's built-in manual payment), product categories and the storefront's
 * publishable API key. Products are imported separately (see import-shopify.ts)
 * or added in the admin.
 */
import { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createProductCategoriesWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  createShippingOptionsWorkflow,
  createShippingProfilesWorkflow,
  createStockLocationsWorkflow,
  createTaxRegionsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
  updateStoresWorkflow,
} from "@medusajs/medusa/core-flows"

// ---- Edit these to change delivery charges (in Taka) ----
const INSIDE_DHAKA_FEE = Number(process.env.INSIDE_DHAKA_FEE || 70)
const OUTSIDE_DHAKA_FEE = Number(process.env.OUTSIDE_DHAKA_FEE || 130)

// Main shop categories (handle -> name). Matches the current keencares.com menu.
export const KEENCARES_CATEGORIES: { handle: string; name: string; description: string }[] = [
  { handle: "supplements", name: "Supplements", description: "Vitamins, minerals and daily supplements from USA, UK and more." },
  { handle: "health-care", name: "Health Care", description: "Everyday health care and treatment essentials." },
  { handle: "beauty", name: "Beauty", description: "Original skincare, hair care and cosmetics." },
  { handle: "baby-mom", name: "Baby & Mom Care", description: "Gentle care for mothers and little ones." },
  { handle: "medical-devices", name: "Medical Devices", description: "BP monitors, glucometers, rollers and home devices." },
  { handle: "nutrition", name: "Nutrition", description: "Sports and wellness nutrition." },
  { handle: "medical-orthopedic-surgical", name: "Orthopedic & Surgical", description: "Supports, braces and surgical items." },
  { handle: "sexual-wellness", name: "Sexual Wellness", description: "Discreetly packed intimate wellness products." },
  { handle: "grocery", name: "Grocery", description: "Imported food and grocery." },
]

export default async function setupStore({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const storeService = container.resolve(Modules.STORE)
  const salesChannelService = container.resolve(Modules.SALES_CHANNEL)
  const regionService = container.resolve(Modules.REGION)
  const fulfillmentService = container.resolve(Modules.FULFILLMENT)
  const stockLocationService = container.resolve(Modules.STOCK_LOCATION)
  const taxService = container.resolve(Modules.TAX)
  const productService = container.resolve(Modules.PRODUCT)

  const [store] = await storeService.listStores()

  // ---------- sales channel ----------
  let [channel] = await salesChannelService.listSalesChannels({ name: "Default Sales Channel" })
  if (!channel) {
    const { result } = await createSalesChannelsWorkflow(container).run({
      input: { salesChannelsData: [{ name: "Default Sales Channel" }] },
    })
    channel = result[0]
  }

  // ---------- store: name + BDT ----------
  await updateStoresWorkflow(container).run({
    input: {
      selector: { id: store.id },
      update: {
        name: "KeenCares",
        supported_currencies: [{ currency_code: "bdt", is_default: true }],
        default_sales_channel_id: channel.id,
      },
    },
  })
  logger.info("Store set to KeenCares / BDT")

  // ---------- region ----------
  let [region] = await regionService.listRegions({ name: "Bangladesh" })
  if (!region) {
    const { result } = await createRegionsWorkflow(container).run({
      input: {
        regions: [
          {
            name: "Bangladesh",
            currency_code: "bdt",
            countries: ["bd"],
            // pp_system_default = Medusa's manual payment. Shown as "Cash on Delivery" in the storefront.
            payment_providers: ["pp_system_default"],
            automatic_taxes: true,
          },
        ],
      },
    })
    region = result[0]
    logger.info("Created region Bangladesh")
  }

  const taxRegions = await taxService.listTaxRegions({ country_code: "bd" })
  if (!taxRegions.length) {
    await createTaxRegionsWorkflow(container).run({
      input: [{ country_code: "bd", provider_id: "tp_system" }],
    })
  }

  // ---------- warehouse + delivery ----------
  let [location] = await stockLocationService.listStockLocations({ name: "Dhaka Warehouse" })
  if (!location) {
    const { result } = await createStockLocationsWorkflow(container).run({
      input: {
        locations: [
          { name: "Dhaka Warehouse", address: { city: "Dhaka", country_code: "BD", address_1: "" } },
        ],
      },
    })
    location = result[0]

    await updateStoresWorkflow(container).run({
      input: { selector: { id: store.id }, update: { default_location_id: location.id } },
    })
    await link.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: location.id },
      [Modules.FULFILLMENT]: { fulfillment_provider_id: "manual_manual" },
    })
    await linkSalesChannelsToStockLocationWorkflow(container).run({
      input: { id: location.id, add: [channel.id] },
    })
    logger.info("Created Dhaka Warehouse")
  }

  let [profile] = await fulfillmentService.listShippingProfiles({ type: "default" })
  if (!profile) {
    const { result } = await createShippingProfilesWorkflow(container).run({
      input: { data: [{ name: "Default Shipping Profile", type: "default" }] },
    })
    profile = result[0]
  }

  const existingSets = await fulfillmentService.listFulfillmentSets({ name: "Bangladesh Delivery" })
  if (!existingSets.length) {
    const set = await fulfillmentService.createFulfillmentSets({
      name: "Bangladesh Delivery",
      type: "shipping",
      service_zones: [{ name: "Bangladesh", geo_zones: [{ country_code: "bd", type: "country" }] }],
    })
    await link.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: location.id },
      [Modules.FULFILLMENT]: { fulfillment_set_id: set.id },
    })

    const rules = [
      { attribute: "enabled_in_store", value: "true", operator: "eq" as const },
      { attribute: "is_return", value: "false", operator: "eq" as const },
    ]
    await createShippingOptionsWorkflow(container).run({
      input: [
        {
          name: "Inside Dhaka",
          price_type: "flat",
          provider_id: "manual_manual",
          service_zone_id: set.service_zones[0].id,
          shipping_profile_id: profile.id,
          type: { label: "Inside Dhaka", description: "Delivery in 1-2 days", code: "inside-dhaka" },
          prices: [
            { currency_code: "bdt", amount: INSIDE_DHAKA_FEE },
            { region_id: region.id, amount: INSIDE_DHAKA_FEE },
          ],
          rules,
        },
        {
          name: "Outside Dhaka",
          price_type: "flat",
          provider_id: "manual_manual",
          service_zone_id: set.service_zones[0].id,
          shipping_profile_id: profile.id,
          type: { label: "Outside Dhaka", description: "Delivery in 2-4 days", code: "outside-dhaka" },
          prices: [
            { currency_code: "bdt", amount: OUTSIDE_DHAKA_FEE },
            { region_id: region.id, amount: OUTSIDE_DHAKA_FEE },
          ],
          rules,
        },
      ],
    })
    logger.info(`Created delivery options: Inside Dhaka ৳${INSIDE_DHAKA_FEE}, Outside Dhaka ৳${OUTSIDE_DHAKA_FEE}`)
  }

  // ---------- categories ----------
  const existingCats = await productService.listProductCategories(
    { handle: KEENCARES_CATEGORIES.map((c) => c.handle) },
    { select: ["id", "handle"] }
  )
  const have = new Set(existingCats.map((c) => c.handle))
  const missing = KEENCARES_CATEGORIES.filter((c) => !have.has(c.handle))
  if (missing.length) {
    await createProductCategoriesWorkflow(container).run({
      input: {
        product_categories: missing.map((c, i) => ({
          name: c.name,
          handle: c.handle,
          description: c.description,
          is_active: true,
          rank: i,
        })),
      },
    })
    logger.info(`Created ${missing.length} categories`)
  }

  // ---------- publishable key for the storefront ----------
  const { data: keys } = await query.graph({
    entity: "api_key",
    fields: ["id", "token"],
    filters: { type: "publishable" },
  })
  let key = keys?.[0] as { id: string; token: string } | undefined
  if (!key) {
    const { result } = await createApiKeysWorkflow(container).run({
      input: { api_keys: [{ title: "KeenCares Storefront", type: "publishable", created_by: "" }] },
    })
    key = result[0] as any
  }
  await linkSalesChannelsToApiKeyWorkflow(container).run({
    input: { id: key!.id, add: [channel.id] },
  })

  logger.info(`Store setup complete. Publishable key: ${key!.token}`)
}

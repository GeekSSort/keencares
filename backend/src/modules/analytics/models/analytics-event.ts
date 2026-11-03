import { model } from "@medusajs/framework/utils"

// One visitor action on the shop (page view, add to cart, checkout start, order, product view), sent by the storefront.
// Feeds the admin Analytics page and the live map. Written in Medusa's own model style: the old decorator-style entity
// could be created but not queried through the service (every read failed).
const AnalyticsEvent = model
  .define("kc_analytics_event", {
    id: model.id({ prefix: "kae" }).primaryKey(),
    session_id: model.text(),
    type: model.text(), // page_view | add_to_cart | checkout_start | order_complete | product_view
    product_id: model.text().nullable(),
    variant_id: model.text().nullable(),
    order_id: model.text().nullable(),
    value: model.number().nullable(),
    country_code: model.text().nullable(),
    city: model.text().nullable(),
    lat: model.float().nullable(),
    lng: model.float().nullable(),
    referrer: model.text().nullable(),
    utm_source: model.text().nullable(),
    utm_medium: model.text().nullable(),
    utm_campaign: model.text().nullable(),
  })
  .indexes([{ on: ["created_at"] }, { on: ["session_id"] }, { on: ["type"] }, { on: ["order_id"] }])

export { AnalyticsEvent }

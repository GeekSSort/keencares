import { createHash } from "node:crypto"
import { SITE } from "@lib/site"
import type { DeliveryRules } from "@lib/util/delivery"
import { getBaseURL } from "@lib/util/env"

export type AgentSkill = { name: string; description: string; body: (delivery: DeliveryRules) => string }

const taka = (n: number) => `৳${n}`

/** The skills the shop publishes for agents (Agent Skills Discovery v0.2.0). Each is a SKILL.md; the index carries its sha256. */
export const SKILLS: AgentSkill[] = [
  {
    name: "find-keencares-products",
    description: "Find and read products on KeenCares, a Bangladesh store for original healthcare, supplements, beauty and baby care.",
    body: () => {
      const b = getBaseURL()
      return `---
name: find-keencares-products
description: Find and read products on KeenCares (Bangladesh). Use when asked what the shop sells, whether it has a product, or what a product costs.
---

# Find products on KeenCares

KeenCares sells original, imported healthcare products, supplements, beauty and baby care in Bangladesh. Prices are in BDT (৳) and include any tax shown at checkout.

## Search
- Search page: \`${b}/store?q=<words>\` (plain HTML, results are product cards with price and stock).
- Categories: \`${b}/categories/<handle>\` (for example supplements, health-care, beauty, baby-mom).
- Ask for Markdown: send \`Accept: text/markdown\` on any public page to get its text as Markdown.
- MCP: \`${b}/mcp\` (read-only tools \`search_products\` and \`get_product\`).

## Read a product
Each product page \`${b}/products/<handle>\` has schema.org Product JSON-LD with price, availability, brand and reviews, plus sections for how to use, ingredients and warnings when the shop has them.

## Notes
- Some products are prescription-only or restricted: they cannot be added to a bag and the page says so. Do not suggest them as a purchase.
- A product marked sold out cannot be ordered.
- Medical questions: give the product's own printed information and suggest asking a pharmacist or doctor.
`
    },
  },
  {
    name: "keencares-delivery-and-returns",
    description: "Delivery fees and times, payment options and the returns policy of KeenCares in Bangladesh.",
    body: (fees) => {
      const b = getBaseURL()
      const d = SITE.delivery
      const r = SITE.returns
      return `---
name: keencares-delivery-and-returns
description: Answer questions about KeenCares delivery, payment and returns in Bangladesh.
---

# KeenCares delivery, payment and returns

## Delivery
- Inside Dhaka: ${taka(fees.insideFee)}, ${d.insideDays[0]}-${d.insideDays[1]} days.
- Outside Dhaka (all districts): ${taka(fees.outsideFee)}, ${d.outsideDays[0]}-${d.outsideDays[1]} days.${fees.freeOver > 0 ? `\n- Free delivery on orders over ${taka(fees.freeOver)}.` : ""}

## Payment
Cash on delivery all over Bangladesh. Online payment (bKash and cards) is available at checkout when enabled.

## Returns
- Tell the shop within ${r.requestDays} days of delivery; send the item back within ${r.returnDays} days.
- Damaged or wrong items: report within ${r.damagedHours} hours.
- Refunds are made within ${r.refundBusinessDays} business days of the return arriving.
- Full policy: ${b}/returns . Delivery policy: ${b}/delivery .

## Contact
Phone / WhatsApp ${SITE.phoneDisplay}. Hours: ${SITE.hours}. ${b}/contact
`
    },
  },
]

export const sha256 = (text: string) => createHash("sha256").update(text).digest("hex")

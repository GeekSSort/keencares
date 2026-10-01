"use client"

import { HttpTypes } from "@medusajs/types"
import Accordion from "./accordion"

type ProductTabsProps = {
  product: HttpTypes.StoreProduct
}

const ProductTabs = ({ product }: ProductTabsProps) => {
  const tabs = [
    product.description
      ? { label: "Description", component: <DescriptionTab product={product} /> }
      : null,
    { label: "Delivery and payment", component: <DeliveryTab /> },
  ].filter(Boolean) as { label: string; component: React.ReactNode }[]

  return (
    <div className="w-full">
      <Accordion type="multiple" defaultValue={["Description"]}>
        {tabs.map((tab) => (
          <Accordion.Item key={tab.label} title={tab.label} headingSize="medium" value={tab.label}>
            {tab.component}
          </Accordion.Item>
        ))}
      </Accordion>
    </div>
  )
}

const DescriptionTab = ({ product }: ProductTabsProps) => (
  <div
    className="py-5 text-[16px] leading-relaxed text-kc-ink whitespace-pre-line max-w-prose"
    data-testid="product-description"
  >
    {product.description}
  </div>
)

const DeliveryTab = () => (
  <ul className="py-5 flex flex-col gap-y-3 text-[15px] text-kc-ink">
    <li>Inside Dhaka: ৳70, usually 1-2 days</li>
    <li>Outside Dhaka: ৳130, usually 2-4 days</li>
    <li>Pay in cash when your order arrives.</li>
  </ul>
)

export default ProductTabs

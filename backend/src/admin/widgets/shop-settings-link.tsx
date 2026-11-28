import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Button, Container, Heading, Text } from "@medusajs/ui"
import { Link } from "react-router-dom"
import { T } from "../lib/lang"

/** Settings > Store used to hold the shop's own settings; they are on the Shop settings page now, and this points there. */
const ShopSettingsLink = () => (
  <Container className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
    <div className="min-w-0">
      <Heading level="h2"><T en="Shop settings" bn="দোকানের সেটিং" /></Heading>
      <Text size="small" className="text-ui-fg-subtle"><T en="Delivery charge, phone, social media, shop rules and the language have their own page." bn="ডেলিভারি চার্জ, ফোন, সোশ্যাল মিডিয়া, দোকানের নিয়ম আর ভাষা এখন আলাদা পেজে।" /></Text>
    </div>
    <Button size="small" variant="secondary" asChild><Link to="/shop-settings"><T en="Open" bn="খুলুন" /></Link></Button>
  </Container>
)

export const config = defineWidgetConfig({ zone: "store.details.after" })
export default ShopSettingsLink

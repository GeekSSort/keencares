import { defineRouteConfig } from "@medusajs/admin-sdk"
import { MapPin } from "@medusajs/icons"
import { Container } from "@medusajs/ui"
import { Suspense } from "react"
import { RowsSkeleton } from "../../components/kc"
import { lazyPart } from "../../lib/lazy-page"

/**
 * Admin > Order map: where website orders come from, and where they are cancelled or come back. The page body (the map
 * library and the district and thana outlines, about 220 KB) is its own download, fetched when the page is opened.
 * Data: GET /admin/kc/order-map (lib/order-map.ts). Owner only (the cashier guard lets cashiers reach the till only).
 */
const OrderMapView = lazyPart<object>(() => import("./view.js"))

const OrderMapPage = () => (
  <Container className="p-0">
    <Suspense fallback={<div className="p-6"><RowsSkeleton /></div>}>
      <OrderMapView />
    </Suspense>
  </Container>
)

export default OrderMapPage
export const config = defineRouteConfig({ label: "Order map", icon: MapPin })

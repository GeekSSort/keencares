import { defineMiddlewares, validateAndTransformBody } from "@medusajs/framework/http"
import multer from "multer"
import { rateLimit } from "../lib/rate-limit"
import { blockRestricted } from "../lib/restricted"
import { lockBundleQuantity, removeWholeBundle } from "../lib/bundle-guards"
import { BannerBody, BannerUpdateBody } from "./admin/kc/banners/validators"
import { ExpenseBody } from "./admin/kc/expenses/validators"
import { PopupBody, PopupUpdateBody } from "./admin/kc/popups/validators"
import { BundleBody } from "./admin/kc/bundles/validators"
import { PostBody, PostUpdateBody } from "./admin/blog-posts/validators"
import { BarcodeBody, CashClosingBody, CostBody, CounterReturnBody, CounterSaleBody, StockBody } from "./admin/kc/counter/validators"
import { PurchaseBody, PurchasePayBody } from "./admin/kc/purchases/validators"
import { StaffRoleBody } from "./admin/kc/staff/validators"
import { cashierGuard } from "../lib/roles"
import { ReviewBody, StockAlertBody } from "./store/reviews/validators"
import { TicketBody, TicketUpdateBody } from "./store/support-tickets/validators"

const photos = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 6 * 1024 * 1024, files: 4 },
})

export default defineMiddlewares({
  routes: [
    // staff roles: a cashier login is refused everything outside the till
    { matcher: "/admin/*", middlewares: [cashierGuard] },
    { matcher: "/admin/kc/staff/:id", method: "POST", middlewares: [validateAndTransformBody(StaffRoleBody)] },
    { matcher: "/admin/kc/purchases", method: "POST", middlewares: [validateAndTransformBody(PurchaseBody)] },
    { matcher: "/admin/kc/purchases/:id/pay", method: "POST", middlewares: [validateAndTransformBody(PurchasePayBody)] },
    { matcher: "/admin/kc/counter/closing", method: "POST", middlewares: [validateAndTransformBody(CashClosingBody)] },
    { matcher: "/admin/blog-posts", method: "POST", middlewares: [validateAndTransformBody(PostBody)] },
    { matcher: "/admin/blog-posts/:id", method: "POST", middlewares: [validateAndTransformBody(PostUpdateBody)] },

    // Reviews: photo upload, posting, helpful votes (rate-limited per IP)
    { matcher: "/store/reviews/uploads", method: "POST", middlewares: [rateLimit(10, 10 * 60_000), photos.array("files", 4)] },
    { matcher: "/store/reviews", method: "POST", middlewares: [rateLimit(5, 10 * 60_000), validateAndTransformBody(ReviewBody)] },
    { matcher: "/store/reviews/:id/helpful", method: "POST", middlewares: [rateLimit(30, 10 * 60_000)] },
    { matcher: "/store/stock-alerts", method: "POST", middlewares: [rateLimit(10, 10 * 60_000), validateAndTransformBody(StockAlertBody)] },
    { matcher: "/store/carts/:id/line-items", method: "POST", middlewares: [blockRestricted] },
    { matcher: "/store/carts/:id/line-items/:line_id", method: "POST", middlewares: [lockBundleQuantity] },
    { matcher: "/store/carts/:id/line-items/:line_id", method: "DELETE", middlewares: [removeWholeBundle] },
    { matcher: "/store/bundles/:id/add", method: "POST", middlewares: [rateLimit(30, 60_000)] },
    { matcher: "/admin/kc/bundles", method: "POST", middlewares: [validateAndTransformBody(BundleBody)] },
    { matcher: "/admin/kc/expenses", method: "POST", middlewares: [validateAndTransformBody(ExpenseBody)] },
    { matcher: "/admin/kc/expenses/:id", method: "POST", middlewares: [validateAndTransformBody(ExpenseBody)] },
    { matcher: "/admin/kc/banners", method: "POST", middlewares: [validateAndTransformBody(BannerBody)] },
    { matcher: "/admin/kc/banners/:id", method: "POST", middlewares: [validateAndTransformBody(BannerUpdateBody)] },
    { matcher: "/admin/kc/popups", method: "POST", middlewares: [validateAndTransformBody(PopupBody)] },
    { matcher: "/admin/kc/popups/:id", method: "POST", middlewares: [validateAndTransformBody(PopupUpdateBody)] },
    { matcher: "/admin/kc/counter/sales", method: "POST", middlewares: [validateAndTransformBody(CounterSaleBody)] },
    { matcher: "/admin/kc/counter/returns", method: "POST", middlewares: [validateAndTransformBody(CounterReturnBody)] },
    { matcher: "/admin/kc/counter/stock", method: "POST", middlewares: [validateAndTransformBody(StockBody)] },
    { matcher: "/admin/kc/counter/cost", method: "POST", middlewares: [validateAndTransformBody(CostBody)] },
    { matcher: "/admin/kc/counter/barcode", method: "POST", middlewares: [validateAndTransformBody(BarcodeBody)] },
    { matcher: "/store/otp/request", method: "POST", middlewares: [rateLimit(8, 10 * 60_000)] },
    { matcher: "/store/otp/verify", method: "POST", middlewares: [rateLimit(20, 10 * 60_000)] },
    { matcher: "/store/phone-auth/*", method: "POST", middlewares: [rateLimit(15, 10 * 60_000)] },
    { matcher: "/store/kc/track", method: "POST", middlewares: [rateLimit(20, 10 * 60_000)] },
    { matcher: "/store/order-confirmations/:id", method: "POST", middlewares: [rateLimit(10, 10 * 60_000)] },

    // Contact form
    { matcher: "/store/support-tickets", method: "POST", middlewares: [rateLimit(5, 30 * 60_000), validateAndTransformBody(TicketBody)] },
    { matcher: "/admin/kc/support-tickets/:id", method: "POST", middlewares: [validateAndTransformBody(TicketUpdateBody)] },
  ],
})

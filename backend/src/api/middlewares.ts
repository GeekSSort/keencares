import { authenticate, defineMiddlewares, validateAndTransformBody } from "@medusajs/framework/http"
import { requireOrderAccess } from "../lib/order-access"
import multer from "multer"
import { rateLimit, windowCap, failedTryLimit } from "../lib/rate-limit"
import { blockRestricted } from "../lib/restricted"
import { blockHidden } from "../lib/website"
import { blockIdentityEdits, requirePassword, unverifiedSignupPhone } from "../lib/customer-guard"
import { guardCartMetadata } from "../lib/cart-guard"
import { freshSession } from "../lib/session-guard"
import { canonicalizeEmail, forgiveEmailCase } from "../lib/signin-case"
import { accountLoginLock } from "../lib/login-guard"
import { lockBundleQuantity, removeWholeBundle } from "../lib/bundle-guards"
import { BannerBody, BannerUpdateBody } from "./admin/kc/banners/validators"
import { AdLeadBody, AdPageBody, AdPageUpdateBody } from "./admin/kc/ad-pages/validators"
import { OfferBody, OfferUpdateBody } from "./admin/kc/offers/validators"
import { ExpenseBody } from "./admin/kc/expenses/validators"
import { PopupBody, PopupUpdateBody } from "./admin/kc/popups/validators"
import { BundleBody } from "./admin/kc/bundles/validators"
import { ConfirmationBody, CourierBookBody, DeliveredBody } from "./admin/kc/orders/validators"
import { ReviewModerationBody } from "./admin/kc/reviews/validators"
import { PostBody, PostUpdateBody } from "./admin/blog-posts/validators"
import { BarcodeBody, CashClosingBody, CashClosingEditBody, CostBody, CounterPaymentEditBody, CounterReturnBody, CounterSaleBody, DueCollectBody, ExpiryBody, HeldBody, OfflineSalesBody, PriceBody, StockBody } from "./admin/kc/counter/validators"
import { PurchaseBody, PurchaseEditBody, PurchasePayBody, SupplierPayBody } from "./admin/kc/purchases/validators"
import { RulesBody } from "./admin/kc/rules/validators"
import { DisplayBody } from "./admin/kc/display/validators"
import { ReceiptBody } from "./admin/kc/receipt/validators"
import { DeviceAskBody, DeviceChangeBody, DeviceOwnPinBody, DeviceRegisterBody, DeviceTokenBody } from "./admin/kc/devices/validators"
import { engineForAdminProducts } from "../lib/admin-product-search"
import { DeliveryBody } from "./admin/kc/delivery/validators"
import { ProductPageBody } from "./admin/kc/product-page/validators"
import { ShopDetailsBody } from "./admin/kc/shop-details/validators"
import { ClientErrorBody } from "./store/kc/client-error/validators"
import { AdAckBody, AdEventBody } from "./store/kc/ad-events/validators"
import { TrackingBody } from "./admin/kc/tracking/validators"
import { reportServerErrors } from "../lib/error-alerts"
import { CourierBody, CourierTestBody } from "./admin/kc/couriers/validators"
import { MetaBody } from "./admin/kc/meta/validators"
import { ContactBody, CrmSettingsBody, LastsBody } from "./admin/kc/crm/validators"
import { StaffAddBody, StaffPinBody, StaffRoleBody } from "./admin/kc/staff/validators"
import { CategoryTaxBody, ProductTaxBody, TaxBody } from "./admin/kc/tax/validators"
import { QuickProductBody, QuickProductEditBody, WebsiteBody } from "./admin/kc/products/validators"
import { ImportStartBody } from "./admin/kc/import/validators"
import { WriteOffBody } from "./admin/kc/writeoffs/validators"
import { SaleBody, SaleUpdateBody } from "./admin/kc/sales/validators"
import { auditNative } from "../lib/activity"
import { cashierGuard } from "../lib/roles"
import { deviceGuard } from "../lib/devices"
import { publicCache } from "../lib/cache-headers"
import { ReviewBody, StockAlertBody } from "./store/reviews/validators"
import { TicketBody, TicketUpdateBody } from "./store/support-tickets/validators"
import { CounterLoyaltyBody, LoyaltyAdjustBody, LoyaltyBody } from "./admin/kc/loyalty/validators"

const photos = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 6 * 1024 * 1024, files: 4 },
})

// the Shopify products export: ~1.7 MB for 370 products, mostly descriptions
const spreadsheet = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024, files: 1 } })

export default defineMiddlewares({
  routes: [
    // every route: a 5xx answer is reported to the owner on Telegram (de-duplicated and capped), see lib/error-alerts.ts
    ...["/store*", "/admin*", "/auth*"].map((matcher) => ({ matcher, middlewares: [reportServerErrors] })),
    { matcher: "/store/kc/client-error", method: "POST", middlewares: [rateLimit(10, 10 * 60_000), validateAndTransformBody(ClientErrorBody)] },
    // browser events relayed to Meta (storefront /api/ev): one shopper makes a few a minute; an order's ack once
    { matcher: "/store/kc/ad-events", method: "POST", middlewares: [rateLimit(120, 60_000), validateAndTransformBody(AdEventBody)] },
    { matcher: "/store/kc/ad-events/ack", method: "POST", middlewares: [rateLimit(20, 10 * 60_000), validateAndTransformBody(AdAckBody)] },
    { matcher: "/admin/kc/tracking", method: "POST", middlewares: [validateAndTransformBody(TrackingBody)] },
    ...["/store/orders/:id", "/store/kc/orders/:id/invoice"].map((matcher) => ({
      matcher,
      method: "GET" as const,
      middlewares: [authenticate("customer", ["session", "bearer"], { allowUnauthenticated: true }), freshSession, requireOrderAccess],
    })),
    // a customer may not change their phone or e-mail here: both are identity keys (loyalty, account lookup)
    // freshSession: a token from before the last password change can't touch the profile or addresses
    { matcher: "/store/customers/me", middlewares: [authenticate("customer", ["session", "bearer"]), freshSession] },
    { matcher: "/store/customers/me", method: "POST", middlewares: [blockIdentityEdits] },
    // the order list is personal data too: a token from before a password reset must not read it
    { matcher: "/store/orders", method: "GET", middlewares: [authenticate("customer", ["session", "bearer"]), freshSession] },
    // a shopper may not write the shop's own kc_ keys into a cart or a line (lib/cart-guard.ts)
    { matcher: "/store/carts/:id", method: "POST", middlewares: [guardCartMetadata] },
    { matcher: "/store/carts/:id/line-items/:line_id", method: "POST", middlewares: [guardCartMetadata] },
    // staff roles: a cashier login is refused everything outside the till
    // private files (the admin's exports): a signed-in staff login; the route itself lets only the owner through
    { matcher: "/static/:key", middlewares: [authenticate("user", ["session", "bearer"])] },
    { matcher: "/admin/*", middlewares: [deviceGuard, cashierGuard] },
    // changes made on Medusa's own screens go into the History too
    { matcher: "/admin/*", middlewares: [auditNative] },
    // the admin's product search goes through the search engine when there is one (misspelt names still find the product)
    { matcher: "/admin/products", method: "GET", middlewares: [engineForAdminProducts] },
    { matcher: "/admin/kc/staff", method: "POST", middlewares: [validateAndTransformBody(StaffAddBody)] },
    { matcher: "/admin/kc/staff/:id", method: "POST", middlewares: [validateAndTransformBody(StaffRoleBody)] },
    { matcher: "/admin/kc/staff/:id/pin", method: "POST", middlewares: [validateAndTransformBody(StaffPinBody)] },
    { matcher: "/admin/kc/writeoffs", method: "POST", middlewares: [validateAndTransformBody(WriteOffBody)] },
    { matcher: "/admin/kc/rules", method: "POST", middlewares: [validateAndTransformBody(RulesBody)] },
    { matcher: "/admin/kc/display", method: "POST", middlewares: [validateAndTransformBody(DisplayBody)] },
    { matcher: "/admin/kc/receipt", method: "POST", middlewares: [validateAndTransformBody(ReceiptBody)] },
    { matcher: "/admin/kc/devices", method: "POST", middlewares: [validateAndTransformBody(DeviceRegisterBody)] },
    { matcher: "/admin/kc/devices/:id", method: "POST", middlewares: [validateAndTransformBody(DeviceChangeBody)] },
    // public: a till computer has no token yet when it asks for one (lib/devices.ts); wrong secrets are limited per address
    { matcher: "/kc/device/token", method: "POST", middlewares: [failedTryLimit(20, 10 * 60_000), validateAndTransformBody(DeviceTokenBody)] },
    // the lock screen of a till computer: who has a PIN, and a person setting their own (e-mail and password); also limited per person in lib/staff-pin.ts
    { matcher: "/kc/device/staff", method: "POST", middlewares: [failedTryLimit(20, 10 * 60_000), validateAndTransformBody(DeviceAskBody)] },
    { matcher: "/kc/device/pin", method: "POST", middlewares: [failedTryLimit(10, 10 * 60_000), validateAndTransformBody(DeviceOwnPinBody)] },
    { matcher: "/admin/kc/receipt/preview", method: "POST", middlewares: [validateAndTransformBody(ReceiptBody)] },
    { matcher: "/admin/kc/delivery", method: "POST", middlewares: [validateAndTransformBody(DeliveryBody)] },
    { matcher: "/admin/kc/product-page", method: "POST", middlewares: [validateAndTransformBody(ProductPageBody)] },
    { matcher: "/admin/kc/shop-details", method: "POST", middlewares: [validateAndTransformBody(ShopDetailsBody)] },
    { matcher: "/admin/kc/couriers", method: "POST", middlewares: [validateAndTransformBody(CourierBody)] },
    { matcher: "/admin/kc/meta", method: "POST", middlewares: [validateAndTransformBody(MetaBody)] },
    { matcher: "/admin/kc/couriers/check", method: "POST", middlewares: [validateAndTransformBody(CourierTestBody)] },
    { matcher: "/admin/kc/crm", method: "POST", middlewares: [validateAndTransformBody(ContactBody)] },
    { matcher: "/admin/kc/crm/settings", method: "POST", middlewares: [validateAndTransformBody(CrmSettingsBody)] },
    { matcher: "/admin/kc/crm/lasts", method: "POST", middlewares: [validateAndTransformBody(LastsBody)] },
    { matcher: "/admin/kc/counter/offline", method: "POST", middlewares: [validateAndTransformBody(OfflineSalesBody)] },
    { matcher: "/admin/kc/counter/dues", method: "POST", middlewares: [validateAndTransformBody(DueCollectBody)] },
    { matcher: "/admin/kc/counter/held", method: "POST", middlewares: [validateAndTransformBody(HeldBody)] },
    { matcher: "/admin/kc/tax", method: "POST", middlewares: [validateAndTransformBody(TaxBody)] },
    { matcher: "/admin/kc/tax/products", method: "POST", middlewares: [validateAndTransformBody(ProductTaxBody)] },
    { matcher: "/admin/kc/tax/category", method: "POST", middlewares: [validateAndTransformBody(CategoryTaxBody)] },
    { matcher: "/admin/kc/import/preview", method: "POST", middlewares: [spreadsheet.single("file")] },
    { matcher: "/admin/kc/import/start", method: "POST", middlewares: [validateAndTransformBody(ImportStartBody)] },
    { matcher: "/admin/kc/products", method: "POST", middlewares: [validateAndTransformBody(QuickProductBody)] },
    { matcher: "/admin/kc/products/:id", method: "POST", middlewares: [validateAndTransformBody(QuickProductEditBody)] },
    { matcher: "/admin/kc/products/:id/website", method: "POST", middlewares: [validateAndTransformBody(WebsiteBody)] },
    { matcher: "/admin/kc/purchases/:id", method: "POST", middlewares: [validateAndTransformBody(PurchaseEditBody)] },
    { matcher: "/admin/kc/counter/sales/:id", method: "POST", middlewares: [validateAndTransformBody(CounterPaymentEditBody)] },
    { matcher: "/admin/kc/counter/closing/:id", method: "POST", middlewares: [validateAndTransformBody(CashClosingEditBody)] },
    { matcher: "/admin/kc/purchases", method: "POST", middlewares: [validateAndTransformBody(PurchaseBody)] },
    { matcher: "/admin/kc/purchases/:id/pay", method: "POST", middlewares: [validateAndTransformBody(PurchasePayBody)] },
    { matcher: "/admin/kc/purchases/pay-supplier", method: "POST", middlewares: [validateAndTransformBody(SupplierPayBody)] },
    { matcher: "/admin/kc/counter/closing", method: "POST", middlewares: [validateAndTransformBody(CashClosingBody)] },
    { matcher: "/admin/blog-posts", method: "POST", middlewares: [validateAndTransformBody(PostBody)] },
    { matcher: "/admin/blog-posts/:id", method: "POST", middlewares: [validateAndTransformBody(PostUpdateBody)] },

    // the public catalogue lists may be kept for a short while (phone, browser, CDN); see lib/cache-headers.ts
    ...["/store/products", "/store/product-categories", "/store/banners", "/store/kc/offers", "/store/kc/offers/:handle", "/store/kc/app-home", "/store/product-tags", "/store/regions"].map((matcher) => ({ matcher, method: "GET" as const, middlewares: [publicCache] })),

    // Ad pages (lib/ad-pages.ts): the page itself may be kept briefly; ordering, the typed-number capture and the visit count are open to
    // anyone, so each is capped per address (the capture also per day: it keeps what it is sent)
    { matcher: "/store/kc/ad-pages/:handle", method: "GET", middlewares: [publicCache] },
    { matcher: "/store/kc/ad-pages/:handle/add", method: "POST", middlewares: [rateLimit(20, 10 * 60_000)] },
    { matcher: "/store/kc/ad-pages/:handle/lead", method: "POST", middlewares: [rateLimit(40, 10 * 60_000), windowCap(150, 24 * 3600_000)] },
    { matcher: "/store/kc/ad-pages/:handle/visit", method: "POST", middlewares: [rateLimit(30, 10 * 60_000)] },
    { matcher: "/admin/kc/ad-pages", method: "POST", middlewares: [validateAndTransformBody(AdPageBody)] },
    { matcher: "/admin/kc/ad-pages/:id", method: "POST", middlewares: [validateAndTransformBody(AdPageUpdateBody)] },
    { matcher: "/admin/kc/ad-leads/:id", method: "POST", middlewares: [validateAndTransformBody(AdLeadBody)] },

    // Reviews: photo upload, posting, helpful votes (rate-limited per IP)
    // the second cap is per day: this route is open to anyone and keeps every file it is sent
    { matcher: "/store/reviews/uploads", method: "POST", middlewares: [rateLimit(10, 10 * 60_000), windowCap(20, 24 * 3600_000), photos.array("files", 4)] },
    // verified + auto-publish is granted only to a signed-in buyer (checked against their own account phone), so allow (but don't require) a customer session
    { matcher: "/store/reviews", method: "POST", middlewares: [rateLimit(5, 10 * 60_000), authenticate("customer", ["session", "bearer"], { allowUnauthenticated: true }), validateAndTransformBody(ReviewBody)] },
    { matcher: "/store/reviews/:id/helpful", method: "POST", middlewares: [rateLimit(30, 10 * 60_000)] },
    { matcher: "/store/stock-alerts", method: "POST", middlewares: [rateLimit(10, 10 * 60_000), validateAndTransformBody(StockAlertBody)] },
    // analytics: the storefront posts visitor events (public, capped against flooding); the live stream for the admin map is /admin/kc/analytics-stream
    { matcher: "/store/analytics", method: "POST", middlewares: [rateLimit(120, 60_000)] },
    { matcher: "/store/carts/:id/line-items", method: "POST", middlewares: [blockRestricted, blockHidden, guardCartMetadata] },
    { matcher: "/store/carts", method: "POST", middlewares: [blockRestricted, blockHidden, guardCartMetadata] },
    { matcher: "/store/carts/:id/line-items/:line_id", method: "POST", middlewares: [lockBundleQuantity] },
    { matcher: "/store/carts/:id/line-items/:line_id", method: "DELETE", middlewares: [removeWholeBundle] },
    { matcher: "/store/bundles/:id/add", method: "POST", middlewares: [rateLimit(30, 60_000)] },
    { matcher: "/admin/kc/bundles", method: "POST", middlewares: [validateAndTransformBody(BundleBody)] },
    { matcher: "/admin/kc/bundles/:id", method: "POST", middlewares: [validateAndTransformBody(BundleBody.partial())] },
    { matcher: "/admin/kc/reviews/:id", method: "POST", middlewares: [validateAndTransformBody(ReviewModerationBody)] },
    { matcher: "/admin/kc/orders/:id/courier", method: "POST", middlewares: [validateAndTransformBody(CourierBookBody)] },
    { matcher: "/admin/kc/orders/:id/confirmation", method: "POST", middlewares: [validateAndTransformBody(ConfirmationBody)] },
    { matcher: "/admin/kc/orders/:id/delivered", method: "POST", middlewares: [validateAndTransformBody(DeliveredBody)] },
    { matcher: "/admin/kc/expenses", method: "POST", middlewares: [validateAndTransformBody(ExpenseBody)] },
    { matcher: "/admin/kc/expenses/:id", method: "POST", middlewares: [validateAndTransformBody(ExpenseBody)] },
    { matcher: "/admin/kc/banners", method: "POST", middlewares: [validateAndTransformBody(BannerBody)] },
    { matcher: "/admin/kc/banners/:id", method: "POST", middlewares: [validateAndTransformBody(BannerUpdateBody)] },
    { matcher: "/admin/kc/offers", method: "POST", middlewares: [validateAndTransformBody(OfferBody)] },
    { matcher: "/admin/kc/offers/:id", method: "POST", middlewares: [validateAndTransformBody(OfferUpdateBody)] },
    { matcher: "/admin/kc/sales", method: "POST", middlewares: [validateAndTransformBody(SaleBody)] },
    { matcher: "/admin/kc/sales/:id", method: "POST", middlewares: [validateAndTransformBody(SaleUpdateBody)] },
    { matcher: "/admin/kc/popups", method: "POST", middlewares: [validateAndTransformBody(PopupBody)] },
    { matcher: "/admin/kc/popups/:id", method: "POST", middlewares: [validateAndTransformBody(PopupUpdateBody)] },
    { matcher: "/admin/kc/counter/sales", method: "POST", middlewares: [validateAndTransformBody(CounterSaleBody)] },
    { matcher: "/admin/kc/counter/returns", method: "POST", middlewares: [validateAndTransformBody(CounterReturnBody)] },
    { matcher: "/admin/kc/counter/stock", method: "POST", middlewares: [validateAndTransformBody(StockBody)] },
    { matcher: "/admin/kc/counter/cost", method: "POST", middlewares: [validateAndTransformBody(CostBody)] },
    { matcher: "/admin/kc/counter/price", method: "POST", middlewares: [validateAndTransformBody(PriceBody)] },
    { matcher: "/admin/kc/counter/expiry", method: "POST", middlewares: [validateAndTransformBody(ExpiryBody)] },
    { matcher: "/admin/kc/counter/barcode", method: "POST", middlewares: [validateAndTransformBody(BarcodeBody)] },
    // sign in and sign up with an email and password: a wrong guess costs the attacker an attempt, per shopper IP
    // (the storefront forwards it on non-GET calls); 10 in 10 minutes is far above a person fumbling a password.
    // accountLoginLock adds a second lock keyed on the e-mail, so guessing spread across many IPs still trips (lib/login-guard.ts)
    { matcher: "/auth/customer/emailpass", method: "POST", middlewares: [rateLimit(10, 10 * 60_000), forgiveEmailCase, accountLoginLock()] },
    // staff too: the e-mail typed with a capital is the same person (lib/signin-case.ts), and wrong passwords are limited (right ones are not counted)
    { matcher: "/auth/user/emailpass", method: "POST", middlewares: [failedTryLimit(10, 10 * 60_000), forgiveEmailCase, accountLoginLock()] },
    // the 6-character rule was only in the browser; Medusa takes any password (lib/customer-guard.ts)
    // register: lower-case the e-mail so one address is one account, not one per spelling (lib/signin-case.ts)
    { matcher: "/auth/customer/emailpass/register", method: "POST", middlewares: [rateLimit(10, 10 * 60_000), canonicalizeEmail, requirePassword] },
    // staff logins are made by the owner (lib/staff.ts calls the auth module directly, not this route), but the public
    // /auth/user/emailpass/register endpoint still exists and otherwise had no limit: cap it so it can't be used to churn auth identities
    { matcher: "/auth/user/emailpass/register", method: "POST", middlewares: [rateLimit(10, 10 * 60_000)] },
    // sign-up: the phone typed there is not verified, so it must not become customer.phone (lib/customer-guard.ts); same e-mail rule
    { matcher: "/store/customers", method: "POST", middlewares: [rateLimit(10, 10 * 60_000), canonicalizeEmail, unverifiedSignupPhone] },
    { matcher: "/store/otp/request", method: "POST", middlewares: [rateLimit(8, 10 * 60_000)] },
    { matcher: "/store/otp/verify", method: "POST", middlewares: [rateLimit(20, 10 * 60_000)] },
    { matcher: "/store/phone-auth/*", method: "POST", middlewares: [rateLimit(15, 10 * 60_000)] },
    { matcher: "/store/kc/track", method: "POST", middlewares: [rateLimit(20, 10 * 60_000)] },
    { matcher: "/store/order-confirmations/:id", method: "POST", middlewares: [rateLimit(10, 10 * 60_000)] },

    // Contact form
    { matcher: "/store/support-tickets", method: "POST", middlewares: [rateLimit(5, 30 * 60_000), validateAndTransformBody(TicketBody)] },
    { matcher: "/admin/kc/support-tickets/:id", method: "POST", middlewares: [validateAndTransformBody(TicketUpdateBody)] },

    // Loyalty points: the programme's rules and manual corrections (owner), the till's lookup and redeem (cashiers too)
    { matcher: "/admin/kc/loyalty", method: "POST", middlewares: [validateAndTransformBody(LoyaltyBody)] },
    { matcher: "/admin/kc/loyalty/adjust", method: "POST", middlewares: [validateAndTransformBody(LoyaltyAdjustBody)] },
    { matcher: "/admin/kc/counter/loyalty", method: "POST", middlewares: [validateAndTransformBody(CounterLoyaltyBody)] },
    // the customer's own points: only reachable signed in
    { matcher: "/store/kc/loyalty", middlewares: [authenticate("customer", ["session", "bearer"]), freshSession] },
    { matcher: "/store/kc/loyalty/redeem", method: "POST", middlewares: [authenticate("customer", ["session", "bearer"]), freshSession, rateLimit(3, 10 * 60_000)] },
  ],
})

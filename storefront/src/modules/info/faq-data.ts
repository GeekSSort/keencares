import { daysLabel, SITE } from "@lib/site"
import { IconName } from "@modules/common/icons/kc-icons"

const D = SITE.delivery
export type QA = { q: string; a: string; link?: { href: string; label: string }; home?: boolean } // home: also shown on the home page
export const FAQ_GROUPS: { title: string; icon: IconName; bg: string; items: QA[] }[] = [
  {
    title: "Products", icon: "pill", bg: "bg-blk-lime",
    items: [
      { home: true, q: "Are your products original?", a: "Yes. We buy only from authorised importers and distributors, and we check the expiry before packing every order. Want the country of origin, importer or expiry date of a product before you order? Call or message us and we'll tell you." },
      { q: "How fresh are expiry dates?", a: "We check the expiry before packing every order. If you'd like the date before you order, call or message us." },
      { q: "Can I order prescription medicine?", a: "Not online. Prescription medicines are marked on their page - call us or visit the shop with a valid prescription and our team will help." },
      { q: "Which product is right for me?", a: "Call or message us and we'll explain the options. For health conditions, pregnancy or if you take medicine, please ask your doctor first - our product information is not medical advice." },
      { q: "An item is out of stock. Will it come back?", a: "Tap “Notify me” on the product page and leave your number - we'll SMS you when it's back." },
    ],
  },
  {
    title: "Orders & payment", icon: "cash", bg: "bg-blk-paper",
    items: [
      { q: "Do I need an account to order?", a: "No. Just your name, phone number and address. An account lets you see past orders and re-order quickly." },
      { home: true, q: "How can I pay?", a: "Cash on delivery anywhere in Bangladesh, or pay online with bKash, or via SSLCommerz with Nagad, Rocket, Visa, Mastercard, Amex or internet banking." },
      { q: "Why did I get an SMS asking me to confirm?", a: "For cash-on-delivery orders we confirm before shipping, to stop fake orders. Tap the link in the SMS (or answer our call) - unconfirmed orders aren't sent." },
      { q: "Can I change or cancel my order?", a: "Yes, until it's handed to the courier. Use the link in your SMS, or call us." },
      { q: "Do you give a receipt?", a: "Yes. Every parcel has an invoice, and you can download it from your order page any time." },
      { q: "Do you have bundle offers?", a: "Yes - bundles of products that work well together, at a lower price than buying separately.", link: { href: "/bundles", label: "See bundles" } },
    ],
  },
  {
    title: "Delivery", icon: "truck", bg: "bg-blk-lime",
    items: [
      { home: true, q: "How much is delivery?", a: `Inside Dhaka City ৳${D.insideFee}, outside Dhaka ৳${D.outsideFee}.${D.freeOver ? ` Free on orders over ৳${D.freeOver.toLocaleString("en-IN")}.` : ""}` },
      { home: true, q: "How long does delivery take?", a: `Usually ${daysLabel(D.insideDays)} inside Dhaka City and ${daysLabel(D.outsideDays)} outside Dhaka, from when your order is confirmed.` },
      { q: "How do I track my parcel?", a: "We SMS you the courier and tracking code when it ships. You can also track it with your phone and order number.", link: { href: "/track", label: "Track order" } },
      { home: true, q: "Can I check the product before paying?", a: "Yes - open the parcel and check it in front of the rider. If it's wrong or damaged, refuse it and you pay nothing." },
    ],
  },
  {
    title: "Returns", icon: "return", bg: "bg-blk-paper",
    items: [
      { home: true, q: "Can I return a product?", a: `Yes, if it's unused and sealed and you ask within ${SITE.returns.requestDays} days of delivery. Opened supplements, cosmetics and medicines can't be returned for hygiene and safety.`, link: { href: "/returns", label: "Full return policy" } },
      { q: "I received a damaged or wrong item.", a: `Tell us within ${SITE.returns.damagedHours} hours with photos. We'll replace it or refund you in full, including delivery.` },
      { q: "How fast are refunds?", a: `Within ${SITE.returns.refundBusinessDays} working days after we receive the return - to your bKash/Nagad wallet, card, or bank account.` },
    ],
  },
  {
    title: "Your account", icon: "user", bg: "bg-white",
    items: [
      { q: "How do I sign in?", a: "With your mobile number and password - or tap “Sign in with a code” and we'll SMS you a one-time code." },
      { q: "I forgot my password.", a: "On the sign-in page tap “Forgot password”. We'll SMS a code so you can set a new one." },
      { q: "I ordered as a guest. Can I see my orders?", a: "Yes. Sign in or create an account with the same mobile number and your earlier orders appear automatically." },
    ],
  },
]

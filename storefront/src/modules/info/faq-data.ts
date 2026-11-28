import { Lang } from "@lib/i18n"
import { DELIVERY_BASE, daysLabel, SITE } from "@lib/site"
import type { DeliveryRules } from "@lib/util/delivery"
import { IconName } from "@modules/common/icons/kc-icons"

const D = SITE.delivery
const R = SITE.returns
const money = (n: number) => n.toLocaleString("en-IN")
export type QA = { q: string; a: string; link?: { href: string; label: string }; home?: boolean } // home: also shown on the home page
type Group = { id: string; title: string; icon: IconName; bg: string; items: QA[] }

/** The questions in the shopper's language. `id` is the anchor, the same in both languages. */
export const faqGroups = (lang: Lang, fees: DeliveryRules = DELIVERY_BASE): Group[] => {
  const { insideFee, outsideFee, freeOver } = fees
  const t = (en: string, bn: string) => (lang === "bn" ? bn : en)
  return [
    {
      id: "products", title: t("Products", "পণ্য"), icon: "pill", bg: "bg-blk-lime",
      items: [
        { home: true, q: t("Are your products original?", "আপনাদের পণ্য কি অরিজিনাল?"), a: t("Yes. We buy only from authorised importers and distributors, and we check the expiry before packing every order. Want the country of origin, importer or expiry date of a product before you order? Call or message us and we'll tell you.", "হ্যাঁ। আমরা শুধু অনুমোদিত আমদানিকারক ও ডিস্ট্রিবিউটরের কাছ থেকে কিনি, আর প্রতিটি অর্ডার প্যাক করার আগে মেয়াদ দেখে নিই। অর্ডারের আগে কোনো পণ্যের দেশ, আমদানিকারক বা মেয়াদ জানতে চাইলে কল বা মেসেজ করুন, জানিয়ে দেব।") },
        { q: t("How fresh are expiry dates?", "মেয়াদ কতদিন থাকে?"), a: t("We check the expiry before packing every order. If you'd like the date before you order, call or message us.", "প্রতিটি অর্ডার প্যাক করার আগে আমরা মেয়াদ দেখে নিই। অর্ডারের আগে তারিখ জানতে চাইলে কল বা মেসেজ করুন।") },
        { q: t("Can I order prescription medicine?", "প্রেসক্রিপশনের ওষুধ কি অর্ডার করা যায়?"), a: t("Not online. Prescription medicines are marked on their page - call us or visit the shop with a valid prescription and our team will help.", "অনলাইনে নয়। প্রেসক্রিপশনের ওষুধ পণ্যের পেজে চিহ্নিত করা থাকে। প্রেসক্রিপশন নিয়ে কল করুন বা দোকানে আসুন, আমরা সাহায্য করব।") },
        { q: t("Which product is right for me?", "আমার জন্য কোন পণ্যটি ঠিক?"), a: t("Call or message us and we'll explain the options. For health conditions, pregnancy or if you take medicine, please ask your doctor first - our product information is not medical advice.", "কল বা মেসেজ করুন, আমরা বুঝিয়ে বলব। কোনো অসুখ থাকলে, গর্ভাবস্থায় বা নিয়মিত ওষুধ খেলে আগে ডাক্তারের পরামর্শ নিন। আমাদের দেওয়া তথ্য ডাক্তারি পরামর্শ নয়।") },
        { q: t("An item is out of stock. Will it come back?", "পণ্য স্টকে নেই। আবার আসবে?"), a: t("Tap “Notify me” on the product page and leave your number - we'll SMS you when it's back.", "পণ্যের পেজে “আমাকে জানান” চেপে মোবাইল নম্বর দিন। স্টকে এলে SMS করব।") },
      ],
    },
    {
      id: "orders-payment", title: t("Orders & payment", "অর্ডার ও পেমেন্ট"), icon: "cash", bg: "bg-blk-paper",
      items: [
        { q: t("Do I need an account to order?", "অর্ডার করতে কি অ্যাকাউন্ট লাগে?"), a: t("No. Just your name, phone number and address. An account lets you see past orders and re-order quickly.", "না। শুধু নাম, মোবাইল নম্বর আর ঠিকানা দিলেই হবে। অ্যাকাউন্ট থাকলে আগের অর্ডার দেখা ও আবার অর্ডার করা সহজ হয়।") },
        { home: true, q: t("How can I pay?", "কীভাবে টাকা দেব?"), a: t("Cash on delivery anywhere in Bangladesh, or pay online with bKash, or via SSLCommerz with Nagad, Rocket, Visa, Mastercard, Amex or internet banking.", "সারা দেশে ক্যাশ অন ডেলিভারি। অনলাইনে বিকাশে, অথবা SSLCommerz দিয়ে নগদ, রকেট, Visa, Mastercard, Amex বা ইন্টারনেট ব্যাংকিংয়ে দিতে পারেন।") },
        { q: t("Why did I get an SMS asking me to confirm?", "কনফার্ম করতে SMS এল কেন?"), a: t("For cash-on-delivery orders we confirm before shipping, to stop fake orders. Tap the link in the SMS (or answer our call) - unconfirmed orders aren't sent.", "ভুয়া অর্ডার ঠেকাতে ক্যাশ অন ডেলিভারির অর্ডার পাঠানোর আগে আমরা কনফার্ম করে নিই। SMS-এর লিংকে চাপুন (অথবা আমাদের কল ধরুন)। কনফার্ম না হলে অর্ডার পাঠানো হয় না।") },
        { q: t("Can I change or cancel my order?", "অর্ডার বদলানো বা বাতিল করা যাবে?"), a: t("Yes, until it's handed to the courier. Use the link in your SMS, or call us.", "হ্যাঁ, কুরিয়ারে দেওয়ার আগে পর্যন্ত। SMS-এর লিংক ব্যবহার করুন অথবা কল করুন।") },
        { q: t("Do you give a receipt?", "রসিদ দেন?"), a: t("Yes. Every parcel has an invoice, and you can download it from your order page any time.", "হ্যাঁ। প্রতিটি পার্সেলে ইনভয়েস থাকে, আর অর্ডারের পেজ থেকে যেকোনো সময় ডাউনলোড করা যায়।") },
        { q: t("Do you have bundle offers?", "কম্বো অফার আছে?"), a: t("Yes - bundles of products that work well together, at a lower price than buying separately.", "হ্যাঁ। একসাথে ব্যবহারের পণ্য মিলিয়ে কম্বো, আলাদা কেনার চেয়ে কম দামে।"), link: { href: "/bundles", label: t("See bundles", "কম্বো অফার দেখুন") } },
      ],
    },
    {
      id: "delivery", title: t("Delivery", "ডেলিভারি"), icon: "truck", bg: "bg-blk-lime",
      items: [
        { home: true, q: t("How much is delivery?", "ডেলিভারি চার্জ কত?"), a: t(`Inside Dhaka City ৳${insideFee}, outside Dhaka ৳${outsideFee}.${freeOver ? ` Free on orders over ৳${money(freeOver)}.` : ""}`, `ঢাকা সিটির ভিতরে ৳${insideFee}, ঢাকার বাইরে ৳${outsideFee}।${freeOver ? ` ৳${money(freeOver)}-এর বেশি অর্ডারে ফ্রি।` : ""}`) },
        { home: true, q: t("How long does delivery take?", "ডেলিভারিতে কতদিন লাগে?"), a: t(`Usually ${daysLabel(D.insideDays)} inside Dhaka City and ${daysLabel(D.outsideDays)} outside Dhaka, from when your order is confirmed.`, `অর্ডার কনফার্ম হওয়ার পর সাধারণত ঢাকা সিটির ভিতরে ${daysLabel(D.insideDays, "bn")}, ঢাকার বাইরে ${daysLabel(D.outsideDays, "bn")}।`) },
        { q: t("How do I track my parcel?", "পার্সেল কোথায় আছে কীভাবে জানব?"), a: t("We SMS you the courier and tracking code when it ships. You can also track it with your phone and order number.", "পার্সেল পাঠানোর সময় কুরিয়ারের নাম ও ট্র্যাকিং কোড SMS করি। মোবাইল নম্বর আর অর্ডার নম্বর দিয়েও ট্র্যাক করতে পারেন।"), link: { href: "/track", label: t("Track order", "অর্ডার ট্র্যাক করুন") } },
        { home: true, q: t("Can I check the product before paying?", "টাকা দেওয়ার আগে পণ্য দেখে নিতে পারব?"), a: t("Yes - open the parcel and check it in front of the rider. If it's wrong or damaged, refuse it and you pay nothing.", "হ্যাঁ। রাইডারের সামনে পার্সেল খুলে দেখে নিন। ভুল বা নষ্ট হলে ফেরত দিন, কোনো টাকা লাগবে না।") },
      ],
    },
    {
      id: "returns", title: t("Returns", "রিটার্ন"), icon: "return", bg: "bg-blk-paper",
      items: [
        { home: true, q: t("Can I return a product?", "পণ্য ফেরত দেওয়া যায়?"), a: t(`Yes, if it's unused and sealed and you ask within ${R.requestDays} days of delivery. Opened supplements, cosmetics and medicines can't be returned for hygiene and safety.`, `হ্যাঁ, পণ্য অব্যবহৃত ও সিল করা থাকলে এবং ডেলিভারির ${R.requestDays} দিনের মধ্যে জানালে। খোলা সাপ্লিমেন্ট, কসমেটিকস ও ওষুধ স্বাস্থ্য ও নিরাপত্তার কারণে ফেরত নেওয়া হয় না।`), link: { href: "/returns", label: t("Full return policy", "রিটার্নের পুরো নিয়ম") } },
        { q: t("I received a damaged or wrong item.", "নষ্ট বা ভুল পণ্য পেয়েছি।"), a: t(`Tell us within ${R.damagedHours} hours with photos. We'll replace it or refund you in full, including delivery.`, `${R.damagedHours} ঘণ্টার মধ্যে ছবিসহ জানান। আমরা বদলে দেব অথবা ডেলিভারি চার্জসহ পুরো টাকা ফেরত দেব।`) },
        { q: t("How fast are refunds?", "রিফান্ড পেতে কতদিন লাগে?"), a: t(`Within ${R.refundBusinessDays} working days after we receive the return - to your bKash/Nagad wallet, card, or bank account.`, `ফেরত পণ্য হাতে পাওয়ার পর ${R.refundBusinessDays} কর্মদিবসের মধ্যে, আপনার বিকাশ/নগদ, কার্ড বা ব্যাংক অ্যাকাউন্টে।`) },
      ],
    },
    {
      id: "your-account", title: t("Your account", "আপনার অ্যাকাউন্ট"), icon: "user", bg: "bg-white",
      items: [
        { q: t("How do I sign in?", "কীভাবে লগইন করব?"), a: t("With your mobile number and password - or tap “Sign in with a code” and we'll SMS you a one-time code.", "মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে। অথবা কোড দিয়ে লগইন বেছে নিন, আমরা SMS-এ একটি কোড পাঠাব।") },
        { q: t("I forgot my password.", "পাসওয়ার্ড ভুলে গেছি।"), a: t("On the sign-in page tap “Forgot password”. We'll SMS a code so you can set a new one.", "লগইন পেজে পাসওয়ার্ড ভুলে যাওয়ার লিংকে চাপুন। SMS-এ কোড পাঠাব, সেটা দিয়ে নতুন পাসওয়ার্ড দিন।") },
        { q: t("I ordered as a guest. Can I see my orders?", "অ্যাকাউন্ট ছাড়া অর্ডার করেছিলাম। সেই অর্ডার দেখতে পাব?"), a: t("Yes. Sign in or create an account with the same mobile number and your earlier orders appear automatically.", "হ্যাঁ। একই মোবাইল নম্বর দিয়ে লগইন করুন বা অ্যাকাউন্ট খুলুন, আগের অর্ডারগুলো নিজে থেকেই চলে আসবে।") },
      ],
    },
  ]
}

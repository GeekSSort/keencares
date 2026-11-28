import { getShopDetails } from "@lib/data/kc"
import { getT } from "@lib/i18n/server"
import { daysLabel, SITE } from "@lib/site"
import InfoPage, { InfoSection } from "@modules/info/info-page"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "Terms & conditions",
  alternates: { canonical: "/terms" },
  description: "The terms for using keencares.com and buying from KeenCares: orders, prices, payment, delivery, returns and your rights as a customer in Bangladesh.",
}

const UPDATED = "1 October 2026"

export default async function TermsPage(props: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await props.params
  const t = await getT()
  const shop = await getShopDetails()
  const sections: InfoSection[] = [
    {
      id: "about",
      title: t("About these terms", "এই শর্তাবলি সম্পর্কে"),
      body: (
        <p>These terms apply when you use keencares.com or buy from KeenCares ({shop.address}). By placing an order you agree to them, together with our <LocalizedClientLink href="/privacy">Privacy policy</LocalizedClientLink>, <LocalizedClientLink href="/delivery">Delivery information</LocalizedClientLink> and <LocalizedClientLink href="/returns">Return &amp; refund policy</LocalizedClientLink>.</p>
      ),
    },
    {
      id: "account",
      title: t("Your account", "আপনার অ্যাকাউন্ট"),
      body: (
        <ul>
          <li>You can order as a guest with just your mobile number, or create an account with your mobile number and a password.</li>
          <li>Keep your password and one-time codes private. Never share an SMS code - KeenCares staff will never ask for it.</li>
          <li>You must give true, complete details. We may suspend accounts used for fraud or abuse.</li>
        </ul>
      ),
    },
    {
      id: "use",
      title: t("Using the site", "সাইট ব্যবহার"),
      body: (
        <p>Don&apos;t misuse the site: no fake orders, fake reviews, scraping, attempts to break security, or anything unlawful. Reviews and photos you post must be your own and honest; we may remove ones that aren&apos;t, and by posting you let us show them on the site.</p>
      ),
    },
    {
      id: "products",
      title: t("Products & health information", "পণ্য ও স্বাস্থ্য-তথ্য"),
      body: (
        <>
          <p>We sell original products from authorised importers and distributors. Product photos are for illustration; packaging can change between batches.</p>
          <p>Information on this site is for general guidance and is <b>not medical advice</b>. Read the label, follow the dose, and talk to a doctor before using supplements if you are pregnant, breastfeeding, taking medicine or have a medical condition.</p>
          <p>Prescription medicines can&apos;t be ordered online. We only supply them by phone or in the shop against a valid prescription.</p>
        </>
      ),
    },
    {
      id: "prices",
      title: t("Prices & payment", "দাম ও পেমেন্ট"),
      body: (
        <>
          <p>Prices are in Bangladeshi Taka (৳) and include applicable taxes. Delivery is charged separately and shown before you order. Where a maximum retail price (MRP) is printed, we never charge more than it.</p>
          <p>You can pay cash on delivery, or online with bKash or SSLCommerz (cards, mobile banking, internet banking). Online payments are handled by those providers; we never see or store your card or PIN.</p>
          <p>If a price is shown wrongly by mistake, we&apos;ll contact you before shipping and you may cancel for a full refund.</p>
        </>
      ),
    },
    {
      id: "orders",
      title: t("Orders & confirmation", "অর্ডার ও কনফার্মেশন"),
      body: (
        <>
          <p>Your order is an offer to buy. It&apos;s accepted when we confirm it - by SMS link or a phone call for cash-on-delivery orders, or after successful payment for prepaid orders.</p>
          <p>We may decline or cancel an order (with a full refund if you paid) if the item is out of stock, the price was wrong, the details look fraudulent, or we can&apos;t reach you to confirm.</p>
        </>
      ),
    },
    {
      id: "cancel",
      title: t("Cancellation", "অর্ডার বাতিল"),
      body: <p>You can cancel any time before the parcel is handed to the courier, using the link in your SMS or by calling us. Prepaid orders are then refunded in full.</p>,
    },
    {
      id: "delivery",
      title: t("Delivery", "ডেলিভারি"),
      body: (
        <p>We usually deliver in {daysLabel(SITE.delivery.insideDays)} inside Dhaka City and {daysLabel(SITE.delivery.outsideDays)} elsewhere in Bangladesh. These are estimates, not guarantees. Ownership and risk pass to you on delivery. Details are on the <LocalizedClientLink href="/delivery">Delivery</LocalizedClientLink> page.</p>
      ),
    },
    {
      id: "returns",
      title: t("Returns & refunds", "রিটার্ন ও রিফান্ড"),
      body: <p>Returns and refunds follow our <LocalizedClientLink href="/returns">Return &amp; refund policy</LocalizedClientLink>. Nothing in these terms takes away your rights under the Consumer Rights Protection Act, 2009.</p>,
    },
    {
      id: "ip",
      title: t("Our content", "আমাদের কনটেন্ট"),
      body: <p>The KeenCares name, logo, design, text and photos on this site belong to KeenCares or its suppliers. Don&apos;t copy them for commercial use without written permission. Brand names belong to their owners.</p>,
    },
    {
      id: "liability",
      title: t("Our responsibility", "আমাদের দায়"),
      body: (
        <p>We take care to keep the site accurate and running, but can&apos;t promise it will always be error-free. As far as the law allows, our responsibility for any order is limited to the amount you paid for it. We are not responsible for loss caused by misuse of a product against its label or medical advice, or by events outside our control.</p>
      ),
    },
    {
      id: "force",
      title: t("Events outside our control", "আমাদের নিয়ন্ত্রণের বাইরের ঘটনা"),
      body: <p>We aren&apos;t liable for delays or failures caused by floods, storms, strikes, hartal, government action, network outages, courier disruption or similar events. We&apos;ll keep you informed and you may cancel affected orders.</p>,
    },
    {
      id: "complaints",
      title: t("Complaints", "অভিযোগ"),
      body: (
        <p>Contact us on the <LocalizedClientLink href="/contact">Contact page</LocalizedClientLink>, by phone {shop.phoneDisplay} or e-mail {shop.email}. You&apos;ll get a ticket number and we&apos;ll respond within 72 hours.</p>
      ),
    },
    {
      id: "law",
      title: t("Law & changes", "আইন ও পরিবর্তন"),
      body: (
        <p>These terms are governed by the laws of Bangladesh, and the courts of Dhaka have jurisdiction. We may update them from time to time; the date at the top shows the latest version, and the terms in force when you ordered apply to that order.</p>
      ),
    },
  ]

  return (
    <InfoPage
      countryCode={countryCode}
      current="/terms"
      title={t("Terms & conditions", "শর্তাবলি")}
      bg="bg-blk-paper"
      updated={t(UPDATED, "1 অক্টোবর 2026")}
      intro={t("The plain-English rules for using keencares.com and buying from us.", "keencares.com ব্যবহার ও আমাদের কাছ থেকে কেনার নিয়ম, সহজ ভাষায়।")}
      bangla={<p>অর্ডার করলে এই শর্তাবলীতে সম্মতি দিচ্ছেন। দাম টাকায়, ট্যাক্স সহ; MRP-র বেশি নেওয়া হয় না। ক্যাশ অন ডেলিভারি অর্ডার SMS বা ফোনে নিশ্চিত হলে পাঠানো হয়। প্রেসক্রিপশনের ওষুধ অনলাইনে অর্ডার করা যায় না। SMS কোড কাউকে দেবেন না।</p>}
      sections={sections}
    />
  )
}

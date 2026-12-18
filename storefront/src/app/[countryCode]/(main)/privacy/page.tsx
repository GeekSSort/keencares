import { getShopDetails } from "@lib/data/kc"
import { getT } from "@lib/i18n/server"
import { SITE } from "@lib/site"
import InfoPage, { InfoSection } from "@modules/info/info-page"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "Privacy policy",
  alternates: { canonical: "/privacy" },
  description: "What KeenCares collects, why, who we share it with and how to ask us to change or delete it.",
}

const UPDATED = "1 October 2026"

export default async function PrivacyPage(props: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await props.params
  const t = await getT()
  const shop = await getShopDetails()
  const sections: InfoSection[] = [
    {
      id: "collect",
      title: t("What we collect", "আমরা কী তথ্য নিই"),
      body: (
        <ul>
          <li><b>Order details:</b> your name, mobile number, delivery address, e-mail (optional) and what you buy.</li>
          <li><b>Account details:</b> your mobile number and password (stored only as a secure hash - we can&apos;t read it).</li>
          <li><b>What you send us:</b> reviews, review photos and messages from the contact form.</li>
          <li><b>Technical data:</b> basic device and browser information, and cookies that keep your bag and login working.</li>
        </ul>
      ),
    },
    {
      id: "use",
      title: t("How we use it", "কী কাজে ব্যবহার করি"),
      body: (
        <ul>
          <li>to process, confirm, deliver and support your orders, including SMS updates;</li>
          <li>to let you sign in with your phone number and see your orders;</li>
          <li>to prevent fraud - for example, we look at past delivery and cancellation history for a phone number before shipping cash-on-delivery orders;</li>
          <li>to answer your questions and complaints;</li>
          <li>to send stock alerts or reminders you asked for. Marketing messages are only sent if you agreed, and you can opt out any time.</li>
        </ul>
      ),
    },
    {
      id: "share",
      title: t("Who we share it with", "কাদের সাথে শেয়ার করি"),
      body: (
        <>
          <p>We <b>never sell</b> your personal data. We share only what&apos;s needed with:</p>
          <ul>
            <li><b>Couriers</b> (e.g. CarryBee): name, phone, address and the amount to collect;</li>
            <li><b>Payment providers</b> (bKash, SSLCommerz): to take and refund payments. Card numbers and PINs go straight to them - we never see them;</li>
            <li><b>SMS and e-mail providers:</b> to deliver our messages to you;</li>
            <li><b>Authorities</b>, when the law requires it.</li>
          </ul>
        </>
      ),
    },
    {
      id: "security",
      title: t("Keeping it safe", "তথ্যের নিরাপত্তা"),
      body: <p>Our site uses HTTPS encryption, passwords are hashed, one-time codes expire after a few minutes, and only staff who need it can see order details. No system is perfectly secure, but we work to protect your data and will tell you if a breach affects you.</p>,
    },
    {
      id: "keep",
      title: t("How long we keep it", "কতদিন রাখি"),
      body: <p>We keep order records for as long as needed for accounting, tax and warranty purposes (usually up to 6 years). Contact-form messages and review photos are kept while useful and can be deleted on request.</p>,
    },
    {
      id: "cookies",
      title: t("Cookies", "কুকি"),
      body: <p>We use essential cookies for your bag, sign-in and region. We may also use analytics or advertising tools to understand how the site is used and to measure our ads. Our own statistics, on our own server, record how pages are used (clicks, scrolling and replays of a visit), with what you type hidden. You can block cookies in your browser, but the bag and login may stop working.</p>,
    },
    {
      id: "rights",
      title: t("Your choices", "আপনার হাতে যা আছে"),
      body: (
        <p>You can ask us to show, correct or delete your personal data, or to stop marketing messages, by contacting us below. We&apos;ll respond within 72 hours. Some order records must be kept by law even after an account is deleted.</p>
      ),
    },
    {
      id: "links",
      title: t("Other websites", "অন্য ওয়েবসাইট"),
      body: <p>Links to other sites (couriers, payment pages, social media) are covered by their own privacy policies, not this one.</p>,
    },
    {
      id: "children",
      title: t("Children", "শিশু"),
      body: <p>Our site is meant for adults. We don&apos;t knowingly collect data from children under 13; if you believe a child has given us data, contact us and we&apos;ll delete it.</p>,
    },
    {
      id: "changes",
      title: t("Changes & contact", "পরিবর্তন ও যোগাযোগ"),
      body: (
        <p>We may update this policy; the date at the top shows the latest version. Questions? <LocalizedClientLink href="/contact">Contact us</LocalizedClientLink>, call {shop.phoneDisplay} or e-mail <a href={`mailto:${shop.email}`}>{shop.email}</a>.</p>
      ),
    },
  ]

  return (
    <InfoPage
      countryCode={countryCode}
      current="/privacy"
      title={t("Privacy policy", "প্রাইভেসি পলিসি")}
      bg="bg-blk-paper"
      updated={t(UPDATED, "1 অক্টোবর 2026")}
      intro={t("Your health shopping is personal. Here's exactly what we collect, why, and who sees it.", "স্বাস্থ্যের কেনাকাটা ব্যক্তিগত বিষয়। আমরা কী তথ্য নিই, কেন নিই আর কে দেখে, সব এখানে।")}
      bangla={<p>আমরা আপনার তথ্য কখনো বিক্রি করি না। অর্ডার ডেলিভারির জন্য শুধু প্রয়োজনীয় তথ্য কুরিয়ার ও পেমেন্ট প্রতিষ্ঠানকে দেওয়া হয়। কার্ড নম্বর বা পিন আমরা দেখি না। তথ্য দেখতে, ঠিক করতে বা মুছতে চাইলে যোগাযোগ করুন।</p>}
      sections={sections}
    />
  )
}

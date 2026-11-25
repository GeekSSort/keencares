import { getFreeDeliveryOver } from "@lib/data/kc"
import { getLang, getT } from "@lib/i18n/server"
import { daysLabel, SITE } from "@lib/site"
import InfoPage, { InfoSection } from "@modules/info/info-page"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Metadata } from "next"

const D = SITE.delivery
export const metadata: Metadata = {
  title: "Delivery information",
  alternates: { canonical: "/delivery" },
  description: `Inside Dhaka ৳${D.insideFee} (${daysLabel(D.insideDays)}), outside Dhaka ৳${D.outsideFee} (${daysLabel(D.outsideDays)}). Cash on delivery all over Bangladesh.`,
}

const UPDATED = "1 October 2026"

export default async function DeliveryPage(props: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await props.params
  const t = await getT()
  const lang = await getLang()
  const freeOver = await getFreeDeliveryOver()
  const en: InfoSection[] = [
    {
      id: "how",
      title: "How your order travels",
      body: (
        <ol>
          <li><b>You place the order.</b> You get an SMS with your order number straight away.</li>
          <li><b>We confirm it.</b> For cash-on-delivery orders the SMS has a link to confirm, or we call you. Unconfirmed orders are not shipped.</li>
          <li><b>We pack it.</b> We check the seal, batch and expiry date and pack it securely.</li>
          <li><b>The courier picks it up.</b> You get a second SMS with the courier name and tracking code.</li>
          <li><b>It arrives.</b> Check the parcel in front of the rider, then pay (if cash on delivery).</li>
        </ol>
      ),
    },
    {
      id: "times",
      title: "Delivery times",
      body: (
        <>
          <p>Times are counted in working days from when we confirm your order.</p>
          <ul>
            <li><b>Inside Dhaka City:</b> {daysLabel(D.insideDays)}</li>
            <li><b>Outside Dhaka</b> (all other districts): {daysLabel(D.outsideDays)}</li>
          </ul>
          <p>Fridays, government holidays, Eid and hartal days, floods or other events outside our control can add delays. We&apos;ll tell you by SMS if your parcel is held up.</p>
        </>
      ),
    },
    {
      id: "couriers",
      title: "Couriers & tracking",
      body: (
        <>
          <p>We ship with trusted couriers such as Steadfast and Pathao, picked for the fastest route to your area. You can follow your parcel any time on the <LocalizedClientLink href="/track">Track order</LocalizedClientLink> page with your phone number and order number, or from your account.</p>
          <p>The rider will call the phone number on your order before arriving - please keep it switched on.</p>
        </>
      ),
    },
    {
      id: "cod",
      title: "Cash on delivery",
      body: (
        <>
          <p>Cash on delivery is available all over Bangladesh. Please keep the exact amount ready - riders may not carry change.</p>
          <p>You may open the outer packaging and check the product in front of the rider. If something is wrong (wrong item, broken seal, damage), refuse it and call us - you pay nothing. Once a product&apos;s own seal is opened it can&apos;t be returned (see <LocalizedClientLink href="/returns">Return &amp; refund</LocalizedClientLink>).</p>
          <p>Refusing a correct, undamaged parcel without a reason costs us the courier fee both ways. Repeated refusals may mean we ask for the delivery fee in advance next time.</p>
        </>
      ),
    },
    {
      id: "address",
      title: "Address & phone tips",
      body: (
        <ul>
          <li>Write a full address: house/road, area, thana and district, plus a landmark.</li>
          <li>Use a mobile number you&apos;ll answer - riders and our team only call that number.</li>
          <li>To change the address after ordering, call us before the parcel is handed to the courier.</li>
        </ul>
      ),
    },
    {
      id: "failed",
      title: "If delivery fails",
      body: (
        <p>If the rider can&apos;t reach you after several tries, the parcel comes back to us and we&apos;ll contact you. We can send it again, but a second delivery fee may apply. Prepaid orders that can&apos;t be delivered are refunded minus the delivery cost.</p>
      ),
    },
  ]
  const TRACK = <LocalizedClientLink href="/track">অর্ডার ট্র্যাক করুন</LocalizedClientLink>
  const bn: InfoSection[] = [
    {
      id: "how",
      title: "অর্ডার যেভাবে পৌঁছায়",
      body: (
        <ol>
          <li><b>আপনি অর্ডার করেন।</b> সাথে সাথে অর্ডার নম্বরসহ একটি SMS পাবেন।</li>
          <li><b>আমরা কনফার্ম করি।</b> ক্যাশ অন ডেলিভারির অর্ডারে SMS-এ কনফার্ম করার লিংক থাকে, অথবা আমরা কল করি। কনফার্ম না হলে অর্ডার পাঠানো হয় না।</li>
          <li><b>আমরা প্যাক করি।</b> সিল, ব্যাচ ও মেয়াদ দেখে ভালোভাবে প্যাক করা হয়।</li>
          <li><b>কুরিয়ার নিয়ে যায়।</b> কুরিয়ারের নাম ও ট্র্যাকিং কোডসহ আরেকটি SMS পাবেন।</li>
          <li><b>আপনার হাতে পৌঁছায়।</b> রাইডারের সামনে পার্সেল দেখে নিন, তারপর টাকা দিন (ক্যাশ অন ডেলিভারি হলে)।</li>
        </ol>
      ),
    },
    {
      id: "times",
      title: "ডেলিভারির সময়",
      body: (
        <>
          <p>অর্ডার কনফার্ম হওয়ার পর থেকে কর্মদিবস হিসাবে সময় ধরা হয়।</p>
          <ul>
            <li><b>ঢাকা সিটির ভিতরে:</b> {daysLabel(D.insideDays, "bn")}</li>
            <li><b>ঢাকার বাইরে</b> (অন্য সব জেলা): {daysLabel(D.outsideDays, "bn")}</li>
          </ul>
          <p>শুক্রবার, সরকারি ছুটি, ঈদ, হরতাল, বন্যা বা আমাদের নিয়ন্ত্রণের বাইরের কারণে দেরি হতে পারে। পার্সেল আটকে গেলে SMS-এ জানাব।</p>
        </>
      ),
    },
    {
      id: "couriers",
      title: "কুরিয়ার ও ট্র্যাকিং",
      body: (
        <>
          <p>আমরা Steadfast ও Pathao-র মতো বিশ্বস্ত কুরিয়ারে পাঠাই, আপনার এলাকায় যেটি দ্রুত পৌঁছায় সেটিতে। মোবাইল নম্বর ও অর্ডার নম্বর দিয়ে {TRACK} পেজে, অথবা আপনার অ্যাকাউন্ট থেকে যেকোনো সময় পার্সেল কোথায় আছে দেখতে পারেন।</p>
          <p>পৌঁছানোর আগে রাইডার অর্ডারের মোবাইল নম্বরে কল করবেন। ফোন চালু রাখুন।</p>
        </>
      ),
    },
    {
      id: "cod",
      title: "ক্যাশ অন ডেলিভারি",
      body: (
        <>
          <p>সারা বাংলাদেশে ক্যাশ অন ডেলিভারি আছে। ভাংতি টাকা সাথে রাখুন, রাইডারের কাছে ভাংতি না-ও থাকতে পারে।</p>
          <p>রাইডারের সামনে বাইরের প্যাকেট খুলে পণ্য দেখে নিতে পারেন। কিছু ভুল থাকলে (ভুল পণ্য, ভাঙা সিল, নষ্ট) ফেরত দিন ও আমাদের কল করুন, কোনো টাকা লাগবে না। পণ্যের নিজের সিল খোলা হলে আর ফেরত নেওয়া যায় না (দেখুন <LocalizedClientLink href="/returns">রিটার্ন ও রিফান্ড</LocalizedClientLink>)।</p>
          <p>ঠিকঠাক পার্সেল কারণ ছাড়া ফেরত দিলে আমাদের যাওয়া-আসা দুই দিকের কুরিয়ার খরচ দিতে হয়। বারবার এমন হলে পরের বার ডেলিভারি চার্জ আগে চাইতে পারি।</p>
        </>
      ),
    },
    {
      id: "address",
      title: "ঠিকানা ও ফোন নিয়ে কিছু কথা",
      body: (
        <ul>
          <li>পুরো ঠিকানা লিখুন: বাসা/রোড, এলাকা, থানা ও জেলা, সাথে কাছের পরিচিত কোনো জায়গা।</li>
          <li>যে নম্বরে কল ধরবেন সেটিই দিন। রাইডার ও আমরা শুধু ওই নম্বরেই কল করি।</li>
          <li>অর্ডারের পর ঠিকানা বদলাতে চাইলে পার্সেল কুরিয়ারে দেওয়ার আগে কল করুন।</li>
        </ul>
      ),
    },
    {
      id: "failed",
      title: "ডেলিভারি না হলে",
      body: (
        <p>রাইডার কয়েকবার চেষ্টা করেও আপনাকে না পেলে পার্সেল আমাদের কাছে ফিরে আসে, তখন আমরা যোগাযোগ করব। আবার পাঠানো যাবে, তবে আবার ডেলিভারি চার্জ লাগতে পারে। আগে টাকা দেওয়া অর্ডার ডেলিভারি না হলে ডেলিভারি খরচ বাদ দিয়ে টাকা ফেরত দেওয়া হয়।</p>
      ),
    },
  ]
  const sections = t(en, bn)

  return (
    <InfoPage
      countryCode={countryCode}
      current="/delivery"
      title={t("Delivery", "ডেলিভারি")}
      bg="bg-blk-lime"
      updated={t(UPDATED, "1 অক্টোবর 2026")}
      intro={t("We deliver to all 64 districts of Bangladesh, with cash on delivery everywhere. Here's what it costs, how long it takes and how to follow your parcel.", "বাংলাদেশের 64 জেলাতেই ডেলিভারি দিই, সবখানে ক্যাশ অন ডেলিভারি। খরচ কত, কতদিন লাগে আর পার্সেল কোথায় আছে কীভাবে দেখবেন, সব এখানে।")}
      sections={sections}
    >
      <div className="mb-8 grid grid-cols-2 gap-3">
        {[
          { where: t("Inside Dhaka City", "ঢাকা সিটির ভিতরে"), fee: D.insideFee, days: D.insideDays, bg: "bg-blk-lime" },
          { where: t("Outside Dhaka", "ঢাকার বাইরে"), fee: D.outsideFee, days: D.outsideDays, bg: "bg-blk-paper" },
        ].map((z) => (
          <div key={z.where} className={`min-w-0 rounded-2xl p-4 small:rounded-[24px] small:border-2 small:border-blk-ink small:p-5 small:shadow-[4px_4px_0_rgb(var(--kc-shadow))] ${z.bg}`}>
            <p className="text-[14px] font-semibold small:font-black small:uppercase small:tracking-[0.12em]">{z.where}</p>
            <p className="kc-shout mt-1 text-[40px] leading-none small:text-[64px]">৳{z.fee}</p>
            <p className="text-[14px] font-semibold small:text-[16px] small:font-bold">{daysLabel(z.days, lang)}<span className="hidden small:inline"> · {t("cash on delivery", "ক্যাশ অন ডেলিভারি")}</span></p>
          </div>
        ))}
        {freeOver > 0 && (
          <p className="col-span-2 rounded-2xl border-2 border-dashed border-blk-ink/40 bg-white p-4 text-[16px] font-bold">
            {t(`Free delivery on orders over ৳${freeOver.toLocaleString("en-IN")}`, `৳${freeOver.toLocaleString("en-IN")}-এর বেশি অর্ডারে ফ্রি ডেলিভারি`)}
          </p>
        )}
      </div>
    </InfoPage>
  )
}

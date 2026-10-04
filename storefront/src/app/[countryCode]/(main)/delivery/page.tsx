import { daysLabel, daysRange, SITE } from "@lib/site"
import InfoPage, { InfoSection } from "@modules/info/info-page"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Metadata } from "next"

const D = SITE.delivery
export const metadata: Metadata = {
  title: "Delivery information",
  alternates: { canonical: `/${process.env.NEXT_PUBLIC_DEFAULT_REGION || "bd"}/delivery` },
  description: `Inside Dhaka ৳${D.insideFee} (${daysLabel(D.insideDays)}), outside Dhaka ৳${D.outsideFee} (${daysLabel(D.outsideDays)}). Cash on delivery all over Bangladesh.`,
}

const UPDATED = "1 October 2026"

export default async function DeliveryPage(props: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await props.params
  const sections: InfoSection[] = [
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

  return (
    <InfoPage
      countryCode={countryCode}
      current="/delivery"
      title="Delivery"
      bg="bg-blk-lime"
      updated={UPDATED}
      intro={<>We deliver to all 64 districts of Bangladesh, with cash on delivery everywhere. Here&apos;s what it costs, how long it takes and how to follow your parcel.</>}
      bangla={<p>সারা বাংলাদেশে ক্যাশ অন ডেলিভারি। ঢাকা সিটির ভিতরে ৳{D.insideFee} ({daysRange(D.insideDays)} কর্মদিবস), ঢাকার বাইরে ৳{D.outsideFee} ({daysRange(D.outsideDays)} কর্মদিবস)। পার্সেল রাইডারের সামনে দেখে নিন।</p>}
      sections={sections}
    >
      <div className="mb-8 grid grid-cols-2 gap-3">
        {[
          { where: "Inside Dhaka City", fee: D.insideFee, days: D.insideDays, bg: "bg-blk-lime" },
          { where: "Outside Dhaka", fee: D.outsideFee, days: D.outsideDays, bg: "bg-blk-paper" },
        ].map((z) => (
          <div key={z.where} className={`min-w-0 rounded-2xl p-4 small:rounded-[24px] small:border-2 small:border-blk-ink small:p-5 small:shadow-[4px_4px_0_rgb(var(--kc-shadow))] ${z.bg}`}>
            <p className="text-[14px] font-semibold small:font-black small:uppercase small:tracking-[0.12em]">{z.where}</p>
            <p className="kc-shout mt-1 text-[40px] leading-none small:text-[64px]">৳{z.fee}</p>
            <p className="text-[14px] font-semibold small:text-[16px] small:font-bold">{daysLabel(z.days)}<span className="hidden small:inline"> · cash on delivery</span></p>
          </div>
        ))}
        {D.freeOver > 0 && (
          <p className="col-span-2 rounded-2xl border-2 border-dashed border-blk-ink/40 bg-white p-4 text-[16px] font-bold">
            Free delivery on orders over ৳{D.freeOver.toLocaleString("en-IN")}
          </p>
        )}
      </div>
    </InfoPage>
  )
}

import { daysLabel, SITE } from "@lib/site"
import InfoPage, { InfoSection } from "@modules/info/info-page"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Metadata } from "next"

const R = SITE.returns
export const metadata: Metadata = {
  title: "Return & refund policy",
  description: `Request a return within ${R.requestDays} days of delivery. Damaged or wrong items: tell us within ${R.damagedHours} hours. Refunds within ${R.refundBusinessDays} working days.`,
}

const UPDATED = "1 October 2026"

export default async function ReturnsPage(props: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await props.params
  const sections: InfoSection[] = [
    {
      id: "eligible",
      title: "What can be returned",
      body: (
        <>
          <p>You can return a product if:</p>
          <ul>
            <li>you ask within <b>{R.requestDays} days</b> of delivery, and send it back within <b>{R.returnDays} days</b>;</li>
            <li>it is <b>unused and unopened</b>, with its seal intact, in the original packaging with all labels, leaflets and freebies;</li>
            <li>you have the order number (it&apos;s in your SMS).</li>
          </ul>
        </>
      ),
    },
    {
      id: "not-returnable",
      title: "What can't be returned",
      body: (
        <>
          <p>For your safety and other customers&apos;, these can&apos;t be returned unless they arrived damaged, wrong or expired:</p>
          <ul>
            <li>opened or used products — supplements, skin care, cosmetics, baby care;</li>
            <li>medicines and anything with a broken seal;</li>
            <li>perishable items and personalised items;</li>
            <li>items bought on clearance or marked &ldquo;final sale&rdquo;.</li>
          </ul>
        </>
      ),
    },
    {
      id: "damaged",
      title: "Damaged, wrong or expired item",
      body: (
        <>
          <p>Best of all, check the parcel in front of the rider and refuse it if something is wrong — you pay nothing.</p>
          <p>If you notice later, tell us within <b>{R.damagedHours} hours</b> of delivery with photos of the product, the seal/expiry and the parcel label. We&apos;ll send a replacement (Dhaka {daysLabel(SITE.delivery.insideDays)}, outside Dhaka {daysLabel(SITE.delivery.outsideDays)}) or refund you in full, including delivery — your choice.</p>
        </>
      ),
    },
    {
      id: "how",
      title: "How to return",
      body: (
        <ol>
          <li>Send a message on the <LocalizedClientLink href="/contact">Contact page</LocalizedClientLink> (topic &ldquo;Return / refund&rdquo;) or call {SITE.phoneDisplay}. You&apos;ll get a ticket number by SMS.</li>
          <li>We&apos;ll confirm whether the item can be returned and how to send it — by courier or drop-off at our Azimpur shop.</li>
          <li>Pack it securely with the order number inside.</li>
          <li>Once we receive and check it, we&apos;ll tell you by SMS and start the refund or exchange.</li>
        </ol>
      ),
    },
    {
      id: "shipping",
      title: "Return delivery cost",
      body: (
        <p>If the return is because of our mistake (damaged, wrong or expired item), we pay all delivery costs. For a change of mind, you pay the return delivery and the original delivery fee is not refunded.</p>
      ),
    },
    {
      id: "refunds",
      title: "Refunds",
      body: (
        <>
          <p>Approved refunds are made within <b>{R.refundBusinessDays} working days</b> after we receive the returned item:</p>
          <ul>
            <li><b>bKash / Nagad / Rocket:</b> to the same wallet you paid from;</li>
            <li><b>Card or internet banking:</b> back to the same card/account (your bank may take a few extra days to show it);</li>
            <li><b>Cash on delivery:</b> to a bKash or Nagad number you give us, or a bank transfer.</li>
          </ul>
        </>
      ),
    },
    {
      id: "cancel",
      title: "Cancelling an order",
      body: (
        <p>You can cancel any time before the order is handed to the courier — use the confirm/cancel link in your SMS, or call us. Requests later than {R.cancelHours} hours after ordering may already be on the way. Prepaid orders that are cancelled are refunded in full.</p>
      ),
    },
  ]

  return (
    <InfoPage
      countryCode={countryCode}
      current="/returns"
      kicker="Policy"
      title="Return & refund"
      bg="bg-blk-rose"
      updated={UPDATED}
      intro={<>Something not right? Check your parcel in front of the rider — and if a problem shows up later, we&apos;ll put it right.</>}
      bangla={
        <ul className="list-disc pl-5">
          <li>ডেলিভারির {R.requestDays} দিনের মধ্যে রিটার্নের অনুরোধ করুন; পণ্য অব্যবহৃত ও সিল-বন্ধ থাকতে হবে।</li>
          <li>ভাঙা, ভুল বা মেয়াদোত্তীর্ণ পণ্য? {R.damagedHours} ঘণ্টার মধ্যে ছবি সহ জানান — আমরা বদলে দেব বা পুরো টাকা ফেরত দেব।</li>
          <li>খোলা/ব্যবহৃত পণ্য ও ওষুধ ফেরত নেওয়া হয় না।</li>
          <li>টাকা ফেরত {R.refundBusinessDays} কর্মদিবসের মধ্যে।</li>
        </ul>
      }
      sections={sections}
    >
      <div className="mb-8 grid grid-cols-2 gap-3 medium:grid-cols-4">
        {[
          [`${R.requestDays} days`, "to ask for a return"],
          [`${R.damagedHours} hrs`, "to report damage"],
          [`${R.refundBusinessDays} days`, "to refund (working)"],
          ["৳0", "if it's our mistake"],
        ].map(([n, l], i) => (
          <div key={l} className={`rounded-[22px] border-2 border-blk-ink p-4 ${["bg-blk-lime", "bg-blk-sun", "bg-blk-sky", "bg-white"][i]}`}>
            <p className="kc-shout text-[40px] leading-none">{n}</p>
            <p className="text-[14px] font-bold">{l}</p>
          </div>
        ))}
      </div>
    </InfoPage>
  )
}

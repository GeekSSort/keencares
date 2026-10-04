import { getT } from "@lib/i18n/server"
import { daysLabel, SITE } from "@lib/site"
import { DeliveryVan, HandoverScene, PackingScene } from "@modules/common/components/cartoons"
import { SectionHead } from "@modules/mobile/list"

const D = SITE.delivery
/** Home page: the order's journey as one cartoon strip: packing on the left, the van in the middle, the handover on the right. */
export default async function OrderStory() {
  const t = await getT()
  const title = t("From our shelf to your door", "আমাদের শেলফ থেকে আপনার দরজায়")
  const STEPS = [
    { title: t("Picked & packed", "বাছাই ও প্যাক"), text: t("Taken from our shelf in Azimpur, expiry checked, sealed in a box.", "আজিমপুরের দোকান থেকে নিয়ে, মেয়াদ দেখে, বাক্সে সিল করা হয়।") },
    { title: t("On the way", "পথে আছে"), text: t(`${daysLabel(D.insideDays)} inside Dhaka City, ${daysLabel(D.outsideDays)} outside. We SMS you the tracking code.`, `ঢাকার ভিতরে ${daysLabel(D.insideDays, "bn")}, বাইরে ${daysLabel(D.outsideDays, "bn")}। ট্র্যাকিং কোড SMS-এ পাঠাই।`) },
    { title: t("Handed to you", "আপনার হাতে"), text: t("Open the parcel in front of the rider. Happy with it? Then you pay.", "রাইডারের সামনে পার্সেল খুলে দেখুন। ঠিক থাকলে তবেই টাকা দিন।") },
  ]
  return (
    <section className="kc-screen py-7 small:py-[clamp(24px,5vh,96px)]">
      <div className="content-container w-full">
        <div className="small:hidden"><SectionHead title={title} /></div>
        <h2 className="kc-shout hidden text-[clamp(48px,9vh,88px)] text-blk-ink small:block">{title}</h2>
        <div className="mt-0 rounded-2xl border-2 border-blk-ink bg-blk-paper px-3 pt-4 small:mt-[clamp(16px,4vh,48px)] small:rounded-[28px] small:px-8 small:pt-8">
          {/* the three scenes share one ground line; the van crosses the middle third */}
          <div className="grid grid-cols-3 items-end" aria-hidden>
            <PackingScene className="w-full" />
            <div className="relative h-full overflow-hidden border-b-[3px] border-blk-ink small:border-b-4">
              <DeliveryVan road={false} calm className="kc-story-van absolute bottom-0 left-0 w-[46%]" />
            </div>
            <HandoverScene className="w-full" />
          </div>
        </div>
        <ol className="mt-3 grid grid-cols-3 gap-2 small:mt-6 small:gap-6">
          {STEPS.map((s, i) => (
            <li key={s.title} className="text-center small:text-left">
              <p className="flex flex-col items-center gap-1.5 text-[14px] font-black leading-tight small:flex-row small:gap-3 small:text-[24px]">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-blk-ink bg-blk-lime text-[14px] text-blk-ink small:h-9 small:w-9 small:text-[16px]">{i + 1}</span>
                {s.title}
              </p>
              <p className="mt-1 text-[12px] leading-snug text-blk-ink/70 small:mt-2 small:text-[16px]">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

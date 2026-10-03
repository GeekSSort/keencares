import { daysLabel, SITE } from "@lib/site"
import { DeliveryVan, HandoverScene, PackingScene } from "@modules/common/components/cartoons"
import { SectionHead } from "@modules/mobile/list"

const D = SITE.delivery
const STEPS = [
  { title: "Picked & packed", text: "Taken from our shelf in Azimpur, expiry checked, sealed in a box." },
  { title: "On the way", text: `${daysLabel(D.insideDays)} inside Dhaka City, ${daysLabel(D.outsideDays)} outside. We SMS you the tracking code.` },
  { title: "Handed to you", text: "Open the parcel in front of the rider. Happy with it? Then you pay." },
]

/** Home page: the order's journey as one cartoon strip: packing on the left, the van in the middle, the handover on the right. */
export default function OrderStory() {
  return (
    <section className="kc-screen py-7 small:py-[clamp(24px,5vh,96px)]">
      <div className="content-container w-full">
        <div className="small:hidden"><SectionHead title="From our shelf to your door" /></div>
        <h2 className="kc-shout hidden text-[clamp(48px,9vh,88px)] text-blk-ink small:block">From our shelf to your door</h2>
        <div className="mt-0 rounded-2xl border-2 border-blk-ink bg-blk-paper px-3 pt-4 small:mt-[clamp(16px,4vh,48px)] small:rounded-[28px] small:px-8 small:pt-8">
          {/* the three scenes share one ground line; the van crosses the middle third */}
          <div className="grid grid-cols-3 items-end" aria-hidden>
            <PackingScene className="w-full" />
            <div className="relative h-full border-b-[3px] border-blk-ink small:border-b-4">
              <div className="absolute inset-0 overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_22%,#000_78%,transparent)]">
                <DeliveryVan road={false} className="kc-story-van absolute bottom-0 w-[58%]" />
              </div>
            </div>
            <HandoverScene className="w-full" />
          </div>
        </div>
        <ol className="mt-3 grid grid-cols-3 gap-2 small:mt-6 small:gap-6">
          {STEPS.map((s, i) => (
            <li key={s.title} className="text-center small:text-left">
              <p className="flex flex-col items-center gap-1.5 text-[14px] font-black leading-tight small:flex-row small:gap-3 small:text-[24px]">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-blk-ink bg-blk-lime text-[13px] text-blk-ink small:h-9 small:w-9 small:text-[16px]">{i + 1}</span>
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

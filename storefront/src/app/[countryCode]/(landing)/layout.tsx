import Attribution from "@modules/layout/components/attribution"

/**
 * Ad pages (/lp/<name>): a page of their own for one product, opened from an ad. No shop header, menu, bag or tab bar on purpose:
 * the order form is on the page. Attribution keeps which ad brought the visitor, so the order is counted on Admin > Ads.
 */
export default function LandingLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Attribution />
      {children}
    </>
  )
}

/* eslint-disable @next/next/no-img-element */
/** The KeenCares logo; swaps to light lettering in dark mode. */
export default function BrandLogo({ className = "h-9 w-auto" }: { className?: string }) {
  return (
    <>
      <img src="/keencares-logo.svg" alt="KeenCares" width={2000} height={567} className={`${className} dark:hidden`} />
      <img src="/keencares-logo-dark.svg" alt="KeenCares" width={2000} height={567} className={`${className} hidden dark:block`} />
    </>
  )
}

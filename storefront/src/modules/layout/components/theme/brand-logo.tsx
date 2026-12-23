/* eslint-disable @next/next/no-img-element */
/** The KeenCares logo; swaps to light lettering in dark mode. The dark one is lazy: a browser skips a lazy image that is display:none, so a light-mode visitor (the default) does not download it. */
export default function BrandLogo({ className = "h-9 w-auto" }: { className?: string }) {
  return (
    <>
      <img src="/keencares-logo.svg" alt="KeenCares" width={2000} height={567} className={`${className} dark:hidden`} />
      <img src="/keencares-logo-dark.svg" alt="KeenCares" width={2000} height={567} loading="lazy" className={`${className} hidden dark:block`} />
    </>
  )
}

import LocalizedClientLink from "@modules/common/components/localized-client-link"

// A plain text link in the desktop header (Blog, Track order): 16px, a green underline that grows on hover. Hidden on phones.
const STYLE =
  "relative hidden items-center py-2 text-[16px] font-semibold hover:text-blk-leaf small:inline-flex after:absolute after:inset-x-0 after:bottom-1 after:h-0.5 after:origin-left after:scale-x-0 after:rounded-full after:bg-blk-green after:transition-transform after:duration-300 hover:after:scale-x-100"

export default function NavLink({ href, children, className = "" }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <LocalizedClientLink href={href} className={`${STYLE} ${className}`}>
      {children}
    </LocalizedClientLink>
  )
}

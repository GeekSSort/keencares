/** Desktop: keeps the web header pinned. (Phones use the app top bar instead.) */
export default function HideOnScroll({ children }: { children: React.ReactNode }) {
  return <div className="sticky inset-x-0 top-0 z-50">{children}</div>
}

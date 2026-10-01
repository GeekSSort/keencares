/** Re-mounts on every navigation, so each page slides in like an app screen. */
export default function MainTemplate({ children }: { children: React.ReactNode }) {
  return <div className="kc-page">{children}</div>
}

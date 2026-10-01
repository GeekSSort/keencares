import { ViewTransition } from "react"

const MOTION = { "nav-forward": "nav-forward", "nav-back": "nav-back", "nav-tab": "nav-tab", default: "nav-fade" }

/**
 * Re-mounts on every navigation. On phones, links push the next screen in from the
 * right (iOS), Back slides it away, tab switches crossfade; the top bar and tab bar
 * stay put. Browsers without View Transitions simply navigate.
 */
export default function MainTemplate({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter={MOTION} exit={MOTION} default="none">
      <div>{children}</div>
    </ViewTransition>
  )
}

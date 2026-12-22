import { Image } from 'expo-image'
import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useState, type RefObject } from 'react'
import { AccessibilityInfo, type ViewInstance } from 'react-native'
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { media, thumb } from '@/lib/api'

/** The photo of what was just added flies into the bag that is on the screen, as in the website. */
const SIZE = 84
export const FLIGHT_MS = 520
type Spot = { x: number; y: number; w: number }
type Trip = { id: number; source: string; from: Spot; to: Spot }
let launch: ((t: Trip) => void) | null = null
let trips = 0
let still = false
AccessibilityInfo.isReduceMotionEnabled().then((v) => { still = v }, () => {})

/** Where a bag is drawn now: the button at the top of the focused screen, else the tab bar when a tab is open. */
const bags: { button: ViewInstance | null; tab: ViewInstance | null; tabs: boolean } = { button: null, tab: null, tabs: false }
export function useBagSpot(ref: RefObject<ViewInstance | null>) {
  useFocusEffect(useCallback(() => {
    const me = ref.current
    bags.button = me
    return () => { if (bags.button === me) bags.button = null }
  }, [ref]))
}
export const tabBag = (v: ViewInstance | null) => { bags.tab = v }
export const useTabsOpen = () => useFocusEffect(useCallback(() => { bags.tabs = true; return () => { bags.tabs = false } }, []))

const spot = (v: ViewInstance) => new Promise<Spot | null>((done) => v.measureInWindow((x, y, w, h) => done(w ? { x: x + w / 2, y: y + h / 2, w } : null)))
/** Sends it off; answers whether it flew (no bag on the screen, no photo or "reduce motion": it does not). */
export async function flyToBag(from: ViewInstance | null, source?: string | null) {
  const bag = bags.button ?? (bags.tabs ? bags.tab : null)
  if (still || !launch || !from || !bag || !source) return false
  const [a, b] = await Promise.all([spot(from), spot(bag)])
  if (!a || !b) return false
  launch({ id: ++trips, source, from: a, to: b })
  return true
}

function Ghost({ trip, onEnd }: { trip: Trip; onEnd: () => void }) {
  const p = useSharedValue(0)
  useEffect(() => { p.set(withTiming(1, { duration: FLIGHT_MS, easing: Easing.bezier(0.5, 0, 0.4, 1) }, () => { scheduleOnRN(onEnd) })) }, [p, onEnd])
  const { from, to } = trip
  const big = Math.min(1.5, from.w / SIZE)
  const fly = useAnimatedStyle(() => {
    const t = p.get()
    return {
      opacity: interpolate(t, [0, 0.93, 1], [1, 1, 0]),
      transform: [
        { translateX: interpolate(t, [0, 1], [from.x, to.x]) - SIZE / 2 },
        { translateY: interpolate(t, [0, 1], [from.y, to.y]) - Math.sin(Math.PI * t) * 70 - SIZE / 2 }, // a small arc, like something thrown
        { scale: interpolate(t, [0, 0.25, 1], [big, big * 0.9, 0.22]) },
      ],
    }
  })
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: SIZE, height: SIZE, borderRadius: SIZE / 2, backgroundColor: '#FFFFFF', padding: 14, boxShadow: '0px 8px 20px rgba(14,40,26,0.25)' }, fly]}>
      <Image source={thumb(media(trip.source), 256)} contentFit="contain" style={{ flex: 1 }} />
    </Animated.View>
  )
}
/** Mounted once, over everything (the root layout). */
export function Flight() {
  const [trip, setTrip] = useState<Trip | null>(null)
  useEffect(() => { launch = setTrip; return () => { launch = null } }, [])
  const end = useCallback(() => setTrip(null), [])
  return trip ? <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}><Ghost key={trip.id} trip={trip} onEnd={end} /></Animated.View> : null
}

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Pressable, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { Easing, Keyframe, cubicBezier, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated'

/**
 * The app's movements, all of them here so they feel like one hand made them. Each answers a tap or marks a moment; only transform and
 * opacity move (and the width of a bare bar), on the phone's own drawing thread. "Reduce motion" on the phone switches them off.
 */
const OUT = Easing.bezier(0.23, 1, 0.32, 1)
export const CSS_OUT = cubicBezier(0.23, 1, 0.32, 1)

/** A thing sinks a little under the finger. `press` goes on what is tapped, `sink` on what moves. */
export function useSink(scale = 0.97) {
  const [down, setDown] = useState(false)
  const still = useReducedMotion()
  return {
    press: { onPressIn: () => setDown(true), onPressOut: () => setDown(false) },
    sink: { transform: [{ scale: down && !still ? scale : 1 }], ...(down && still ? { opacity: 0.7 } : null), transitionProperty: ['transform', 'backgroundColor', 'borderColor'] as ('transform' | 'backgroundColor' | 'borderColor')[], transitionDuration: 130, transitionTimingFunction: CSS_OUT },
  }
}
const Base = Animated.createAnimatedComponent(Pressable)
/** A Pressable that sinks. Its colours glide when they change (a chip that is chosen). */
export function Press({ style, scale, onPressIn, onPressOut, ...rest }: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; scale?: number }) {
  const { press, sink } = useSink(scale)
  return <Base {...rest} onPressIn={(e: GestureResponderEvent) => { press.onPressIn(); onPressIn?.(e) }} onPressOut={(e: GestureResponderEvent) => { press.onPressOut(); onPressOut?.(e) }} style={[style, sink]} />
}

/** Comes in from a little below, one after another by `i`. For screens seen once in a while, never for a list. */
export const rise = (i = 0, from = 18) => new Keyframe({ 0: { opacity: 0, transform: [{ translateY: from }] }, 100: { opacity: 1, transform: [{ translateY: 0 }], easing: OUT } }).duration(380).delay(i * 70)
/** Lands with a small bounce. */
export const pop = (delay = 0) => new Keyframe({ 0: { opacity: 0, transform: [{ scale: 0.6 }] }, 60: { opacity: 1, transform: [{ scale: 1.12 }], easing: OUT }, 100: { opacity: 1, transform: [{ scale: 1 }], easing: OUT } }).duration(340).delay(delay)
const roll = (from: number) => new Keyframe({ 0: { opacity: 0, transform: [{ translateY: from }] }, 100: { opacity: 1, transform: [{ translateY: 0 }], easing: OUT } }).duration(200)

/** What it holds changes with a movement: a number rolls up or down, anything else pops. Still when it is first drawn. */
export function Change({ value, children, style }: { value: number | string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const [now, setNow] = useState({ value, by: 0 })
  if (now.value !== value) setNow({ value, by: typeof value === 'number' && typeof now.value === 'number' ? Math.sign(value - now.value) : 2 })
  return <Animated.View key={value} entering={now.by === 0 ? undefined : now.by === 2 ? pop() : roll(now.by * 14)} style={style}>{children}</Animated.View>
}

/** Bounces once each time `on` changes. */
export function Bump({ on, delay = 0, children, style }: { on: number | string; delay?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const k = useSharedValue(1)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    k.set(withDelay(delay, withSequence(withTiming(1.4, { duration: 120, easing: OUT }), withSpring(1, { duration: 420, dampingRatio: 0.5 }))))
  }, [on, delay, k])
  const moved = useAnimatedStyle(() => ({ transform: [{ scale: k.get() }] }))
  return <Animated.View style={[style, moved]}>{children}</Animated.View>
}

/** Shakes its head when `on` turns to something: a box with an error. */
export function useShake(on: unknown) {
  const x = useSharedValue(0)
  useEffect(() => { if (on) x.set(withSequence(...[-7, 7, -5, 5, 0].map((to) => withTiming(to, { duration: 55 })))) }, [on, x])
  return useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }))
}

/** The full part of a bar, 0 to 1; it glides to a new length. */
export const Fill = ({ part, color, height }: { part: number; color: string; height: number }) => (
  <Animated.View style={{ height, borderRadius: height / 2, backgroundColor: color, width: `${Math.round(Math.max(0.04, Math.min(1, part)) * 100)}%`, transitionProperty: 'width', transitionDuration: 500, transitionTimingFunction: CSS_OUT }} />
)

/** Breathes slowly: something is on its way. */
export function Breath({ style }: { style?: StyleProp<ViewStyle> }) {
  const still = useReducedMotion()
  return <Animated.View style={[style, still ? null : { animationName: { from: { opacity: 1 }, to: { opacity: 0.45 } }, animationDuration: 850, animationIterationCount: 'infinite', animationDirection: 'alternate', animationTimingFunction: 'ease-in-out' }]} />
}

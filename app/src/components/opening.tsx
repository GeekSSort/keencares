import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState, type ReactNode } from 'react'
import { StyleSheet, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { Easing, Keyframe, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated'
import Svg, { Mask, Path, Rect } from 'react-native-svg'
import { scheduleOnRN } from 'react-native-worklets'
import { BANGLA, BRANCH, CUT, K, LEAVES, LETTERS } from '@/components/logo-paths'
import { curtainUp } from '@/lib/opening'
import { C } from '@/lib/theme'

/**
 * The opening. The phone's own splash (`app.json`: the bare K on deep green) stands still while the app loads; this takes over on the
 * very same picture and brings the logo to life: the branch grows, the leaves come out, the name rises, and the curtain goes up.
 * `MARK` must stay the splash's `imageWidth` and `BOX` the frame its picture was drawn in, or the K jumps at the hand-over.
 */
const MARK = 140
const BOX = [-30, 16, 540] as const
const WORD = { x: 604, y: 44, w: 1384, h: 456, wide: 226 }
const OUT = Easing.bezier(0.23, 1, 0.32, 1)
const LEAF = 'M0 34C0 12 14 0 34 0c0 22-12 34-34 34z'
const EXIT = 1750

const Art = ({ children, box = `${BOX[0]} ${BOX[1]} ${BOX[2]} ${BOX[2]}` }: { children: ReactNode; box?: string }) => <Svg width="100%" height="100%" viewBox={box} style={StyleSheet.absoluteFill}>{children}</Svg>
type Frames = ConstructorParameters<typeof Keyframe>[0]

/** `ready`: the app under it can be shown. `quick`: someone who has seen it before gets it in little more than half the time. */
export function Opening({ ready, quick, onGone }: { ready: boolean; quick: boolean; onGone: () => void }) {
  const still = useReducedMotion()
  const { width, height } = useWindowDimensions()
  const pace = quick ? 0.55 : 1
  /** One movement of the film, in the full version's milliseconds. */
  const at = (delay: number, ms: number, frames: Frames) => still ? undefined : new Keyframe(frames).duration(ms * pace).delay(delay * pace)

  const [played, setPlayed] = useState(false)
  useEffect(() => { const t = setTimeout(() => setPlayed(true), still ? 500 : EXIT * pace); return () => clearTimeout(t) }, [still, pace])
  const up = useSharedValue(0), after = useSharedValue(0)
  const go = played && ready
  useEffect(() => {
    if (!go) return
    curtainUp()
    const curve = { duration: still ? 200 : 520 * Math.max(pace, 0.8), easing: Easing.bezier(0.7, 0, 0.2, 1) }
    up.set(withTiming(1, curve))
    after.set(withDelay(still ? 0 : 70, withTiming(1, curve, () => { scheduleOnRN(onGone) })))
  }, [go, still, pace, up, after, onGone])
  const tall = height * 1.12 // the curtain hangs lower than the screen: its round hem comes into sight as it goes up
  const green = useAnimatedStyle(() => still ? { opacity: 1 - up.get() } : { transform: [{ translateY: interpolate(up.get(), [0, 1], [0, -tall]) }] })
  const lime = useAnimatedStyle(() => still ? { opacity: 0 } : { opacity: after.get() > 0 ? 1 : 0, transform: [{ translateY: interpolate(after.get(), [0, 1], [0, -tall]) }] })
  const hem: ViewStyle = { position: 'absolute', left: -width * 0.25, right: -width * 0.25, top: 0, height: tall, borderBottomLeftRadius: width * 0.75, borderBottomRightRadius: width * 0.75, overflow: 'hidden' }

  const lift = -46
  const u = MARK / BOX[2] // one unit of the logo on the screen
  const middle = { position: 'absolute', left: width * 0.75 - MARK / 2, top: height / 2 - MARK / 2, width: MARK, height: MARK } as const // inside the wide curtain
  const raise = (style: StyleProp<ViewStyle>, children: ReactNode) => <Animated.View entering={at(640, 420, { 0: { transform: [{ translateY: 0 }, { scale: 1 }] }, 100: { transform: [{ translateY: lift }, { scale: 1.12 }], easing: OUT } })} style={[style, { transform: [{ translateY: lift }, { scale: 1.12 }] }]}>{children}</Animated.View>

  return (
    <View accessible accessibilityLabel="KeenCares" onLayout={() => SplashScreen.hide()} style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <StatusBar style="light" />
      <Animated.View style={[hem, { backgroundColor: C.lime }, lime]} />
      <Animated.View style={[hem, { backgroundColor: C.deep }, green]}>
        {/* when the last leaf is out: a ring, and leaves thrown out from behind */}
        {!still && [0, 1].map((i) => <Animated.View key={i} style={[middle, { top: middle.top + lift, borderRadius: MARK, borderWidth: 2, borderColor: C.lime, opacity: 0, animationName: { from: { opacity: 0.5, transform: [{ scale: 0.6 }] }, to: { opacity: 0, transform: [{ scale: 2.6 + i }] } }, animationDuration: 900 * pace, animationDelay: (640 + i * 130) * pace, animationTimingFunction: 'ease-out', animationFillMode: 'forwards' }]} />)}
        {!still && Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * 2 * Math.PI + 0.2, far = 150 + (i % 3) * 46, size = 16 + (i % 4) * 5
          return (
            <Animated.View key={i} style={{ position: 'absolute', left: width * 0.75 - size / 2, top: height / 2 + lift - size / 2, width: size, height: size, opacity: 0, animationName: { '0%': { opacity: 0, transform: [{ translateX: Math.cos(a) * 50 }, { translateY: Math.sin(a) * 50 }, { rotate: '0deg' }, { scale: 0.4 }] }, '25%': { opacity: 1 }, '100%': { opacity: 0, transform: [{ translateX: Math.cos(a) * far }, { translateY: Math.sin(a) * far + 30 }, { rotate: `${i % 2 ? 200 : -200}deg` }, { scale: 1 }] } }, animationDuration: 1100 * pace, animationDelay: 620 * pace, animationTimingFunction: 'ease-out', animationFillMode: 'forwards' }}>
              <Svg width={size} height={size} viewBox="0 0 34 34"><Path d={LEAF} fill={i % 3 ? C.lime : C.green} /></Svg>
            </Animated.View>
          )
        })}

        {raise(middle, (
          <>
            {/* the K is whole at first, as on the phone's splash; the branch cuts its way through */}
            <View style={StyleSheet.absoluteFill}>
              <Art><Mask id="cut" maskUnits="userSpaceOnUse" x={BOX[0]} y={BOX[1]} width={BOX[2]} height={BOX[2]}><Rect x={BOX[0]} y={BOX[1]} width={BOX[2]} height={BOX[2]} fill="#FFFFFF" /><Path d={CUT} fill="#000000" /></Mask><Path d={K} fill={C.bg} mask="url(#cut)" /></Art>
            </View>
            {!still && <Animated.View style={[StyleSheet.absoluteFill, { opacity: 1, animationName: { from: { opacity: 1 }, to: { opacity: 0 } }, animationDuration: 200 * pace, animationDelay: 200 * pace, animationFillMode: 'forwards' }]}><Art><Path d={K} fill={C.bg} /></Art></Animated.View>}
            {/* the branch is uncovered from its foot to its tip: the window slides in while its picture stays where it is */}
            <Animated.View entering={at(80, 460, { 0: { transform: [{ translateX: -MARK }] }, 100: { transform: [{ translateX: 0 }], easing: Easing.bezier(0.5, 0, 0.2, 1) } })} style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
              <Animated.View entering={at(80, 460, { 0: { transform: [{ translateX: MARK }] }, 100: { transform: [{ translateX: 0 }], easing: Easing.bezier(0.5, 0, 0.2, 1) } })} style={StyleSheet.absoluteFill}><Art><Path d={BRANCH} fill={C.lime} /></Art></Animated.View>
            </Animated.View>
            {LEAVES.map(([x, y, d], i) => (
              <Animated.View key={i} entering={at(230 + i * 60, 420, { 0: { opacity: 0, transform: [{ scale: 0.05 }, { rotate: '-50deg' }] }, 55: { opacity: 1, transform: [{ scale: 1.22 }, { rotate: '8deg' }], easing: OUT }, 100: { opacity: 1, transform: [{ scale: 1 }, { rotate: '0deg' }], easing: OUT } })} style={[StyleSheet.absoluteFill, { transformOrigin: [(x - BOX[0]) * u, (y - BOX[1]) * u, 0] }]}><Art><Path d={d} fill={C.lime} /></Art></Animated.View>
            ))}
          </>
        ))}

        <View style={{ position: 'absolute', left: width * 0.75 - WORD.wide / 2, top: height / 2 + 46, width: WORD.wide, height: (WORD.wide * WORD.h) / WORD.w, overflow: 'hidden' }}>
          <Animated.View entering={at(1080, 340, { 0: { opacity: 0 }, 100: { opacity: 1 } })} style={StyleSheet.absoluteFill}><Art box={`${WORD.x} ${WORD.y} ${WORD.w} ${WORD.h}`}><Path d={BANGLA} fill={C.lime} /></Art></Animated.View>
          {LETTERS.map((d, i) => <Animated.View key={i} entering={at(760 + i * 34, 420, { 0: { transform: [{ translateY: 46 }] }, 100: { transform: [{ translateY: 0 }], easing: OUT } })} style={StyleSheet.absoluteFill}><Art box={`${WORD.x} ${WORD.y} ${WORD.w} ${WORD.h}`}><Path d={d} fill={C.bg} /></Art></Animated.View>)}
        </View>
      </Animated.View>
    </View>
  )
}

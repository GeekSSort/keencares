import { router, useIsFocused } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState, type ReactNode, type Ref } from 'react'
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance, type ScrollViewProps, type StyleProp, type TextInputInstance, type TextInputProps, type TextProps, type TextStyle, type ViewStyle } from 'react-native'
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler'
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnRN } from 'react-native-worklets'
import { Icon, type Glyph } from '@/components/icon'
import { Breath, Bump, Change, Press, pop, useShake } from '@/components/motion'
import { C, F, FONT, M, R, S, TAB_BAR } from '@/lib/theme'

/**
 * The status bar for the screen on top. Screens stay mounted under each other (tabs, the stack), and the last bar
 * mounted wins, so only the focused screen may set it: `light` icons on deep green, `dark` everywhere else.
 */
export function ScreenStatusBar({ style }: { style: 'light' | 'dark' }) {
  return useIsFocused() ? <StatusBar style={style} /> : null
}

/**
 * A strip of the screen's own colour behind the clock, there once the page has moved: without it the page's words
 * run through the time and the battery. `scroll` goes on the list, `strip` after it.
 */
export function useShade(color: string = C.bg) {
  const height = useSafeAreaInsets().top
  const [on, setOn] = useState(false)
  return {
    strip: on ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height, backgroundColor: color }} /> : null,
    scroll: { scrollEventThrottle: 32, onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => setOn(e.nativeEvent.contentOffset.y > 4) },
  }
}
/** The page of a screen that starts at the very top of the phone: it scrolls, and `shade` is the colour behind the clock. */
export function Scroller({ shade, children, ...rest }: ScrollViewProps & { shade?: string; ref?: Ref<ScrollViewInstance> }) {
  const { strip, scroll } = useShade(shade)
  return <View style={{ flex: 1 }}><ScrollView {...rest} {...scroll}>{children}</ScrollView>{strip}</View>
}

/** "৳1,690" as a number, so a changed amount rolls the right way. */
const amount = (s: string) => Number(s.replace(/[^\d.]/g, '')) || 0
export const tabular = { fontVariant: ['tabular-nums' as const] }

/** Reading text. `dim` is second-level; `semi` and `bold` are the two heavier weights. */
export function T({ size = 'b', semi, bold, dim, color, style, ...rest }: TextProps & { size?: keyof typeof F; semi?: boolean; bold?: boolean; dim?: boolean; color?: string }) {
  const fontSize = (StyleSheet.flatten(style) as TextStyle | undefined)?.fontSize ?? F[size]
  return <Text {...rest} style={[{ fontFamily: bold ? FONT.bold : semi ? FONT.semi : FONT.body, fontSize, lineHeight: Math.round(fontSize * 1.38), color: color ?? (dim ? C.muted : C.ink), includeFontPadding: false }, style]} />
}

/** Headings, prices and big numbers: condensed and heavy. `head` marks a real heading for a screen reader. */
export function H({ size = 26, color = C.deep, head, style, ...rest }: TextProps & { size?: number; color?: string; head?: boolean }) {
  return <Text accessibilityRole={head ? 'header' : undefined} {...rest} style={[{ fontFamily: FONT.head, fontSize: size, lineHeight: Math.ceil(size * 1.06), color, letterSpacing: -size * 0.008, includeFontPadding: false }, style]} />
}
/** An old price: crossed out, quiet. */
export const Old = ({ children, size = 's' }: { children: string; size?: keyof typeof F }) => <T dim size={size} style={[tabular, { textDecorationLine: 'line-through' }]}>{children}</T>

/**
 * The buttons. `main` (ink, with a lime circle) is the one thing to do on a screen; `lime` is the same on dark or for buying again;
 * `green` buys (Checkout, Place order) and shows the amount as `price`. `soft` is the second choice, `sage` a quiet one in a card, `text` a link.
 */
type BtnProps = { title: string; sub?: string; price?: string; kind?: 'main' | 'lime' | 'green' | 'soft' | 'sage' | 'text'; icon?: Glyph; onPress?: () => void; loading?: boolean; disabled?: boolean; testID?: string; color?: string; style?: StyleProp<ViewStyle> }
export function Btn({ title, sub, price, kind = 'main', icon, onPress, loading, disabled, testID, color, style }: BtnProps) {
  const off = disabled || loading
  const big = kind === 'main' || kind === 'green' || (kind === 'lime' && !price)
  const bg = { main: C.ink, lime: C.lime, green: C.green, soft: C.card, sage: C.sage, text: 'transparent' }[kind]
  const fg = color ?? { main: '#FFFFFF', lime: C.ink, green: '#FFFFFF', soft: C.ink, sage: C.ink, text: C.link }[kind]
  const box = { accessibilityRole: 'button' as const, accessibilityState: { disabled: !!off, busy: !!loading }, disabled: off, onPress, testID }
  if (!big && !price) return (
    <Press {...box} style={[{ minHeight: kind === 'text' ? 44 : 50, borderRadius: R.pill, paddingHorizontal: S.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: S.sm, backgroundColor: bg, borderWidth: kind === 'soft' ? 1 : 0, borderColor: C.edge, opacity: off ? 0.5 : 1 }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} size={19} color={fg} /> : null}
      <T bold color={fg} style={{ textAlign: 'center' }}>{title}</T>
    </Press>
  )
  const round = kind === 'lime' ? C.ink : C.lime
  return (
    <Press {...box} style={[{ minHeight: big ? 62 : 50, borderRadius: 31, paddingLeft: big ? 26 : 20, paddingRight: big ? 8 : 20, flexDirection: 'row', alignItems: 'center', gap: S.sm, backgroundColor: bg, opacity: off && !loading ? 0.45 : 1 }, style]}>
      {!big && icon ? <Icon name={icon} size={19} color={fg} /> : null}
      <View style={{ flex: 1 }}>
        <T bold size={big ? 'l' : 'b'} color={fg} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ lineHeight: 24 }}>{title}</T>
        {!!sub && <T size="s" color={fg} numberOfLines={1} style={{ opacity: 0.85, lineHeight: 17 }}>{sub}</T>}
      </View>
      {loading ? <View style={{ width: 46, alignItems: 'center' }}><ActivityIndicator color={fg} /></View>
        : big && price ? <View style={{ height: 46, borderRadius: 23, paddingHorizontal: 18, backgroundColor: C.lime, justifyContent: 'center', overflow: 'hidden' }}><Change value={amount(price)}><H size={24} color={C.ink} style={tabular}>{price}</H></Change></View>
        : big ? <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: round, alignItems: 'center', justifyContent: 'center' }}><Change value={icon ?? 'arrow-right'}><Icon name={icon ?? 'arrow-right'} size={20} color={round === C.lime ? C.ink : C.lime} /></Change></View>
        : <H size={24} color={fg} style={tabular}>{price}</H>}
    </Press>
  )
}

/** A round button that is only an icon. `count` is the number on the bag. */
export function Round({ icon, label, onPress, bg = C.card, color = C.ink, size = 44, count = 0, testID, disabled, loading }: { icon: Glyph; label: string; onPress?: () => void; bg?: string; color?: string; size?: number; count?: number; testID?: string; disabled?: boolean; loading?: boolean }) {
  return (
    <Press scale={0.9} testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled, busy: !!loading }} disabled={disabled || loading} hitSlop={4} onPress={onPress}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      {loading ? <ActivityIndicator size="small" color={color} /> : <Change value={icon}><Icon name={icon} size={Math.round(size * 0.45)} color={color} /></Change>}
      {count > 0 && <Badge n={count} style={{ position: 'absolute', top: -3, right: -3 }} />}
    </Press>
  )
}
/** The number on a bag. It bounces when the photo of what was added lands on it (`flight.tsx`). */
const BADGE_WAIT = 380
export const Badge = ({ n, dark, style }: { n: number; dark?: boolean; style?: StyleProp<ViewStyle> }) => (
  <Animated.View entering={pop()} style={style}>
    <Bump on={n} delay={BADGE_WAIT} style={{ minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: dark ? C.ink : C.lime, alignItems: 'center', justifyContent: 'center' }}>
      <T bold size="xs" color={dark ? '#FFFFFF' : C.ink} style={[tabular, { lineHeight: 17 }]}>{n}</T>
    </Bump>
  </Animated.View>
)

/** A label over a box to type in, with its error or a short note under it. */
export function Field({ label, error, note, icon, right, style, ref, onFocus, onBlur, ...rest }: TextInputProps & { ref?: Ref<TextInputInstance>; label: string; error?: string; note?: string; icon?: Glyph; right?: ReactNode }) {
  const [here, setHere] = useState(false)
  const shake = useShake(error)
  return (
    <Animated.View style={[{ gap: 6 }, shake]}>
      <T semi size="s">{label}</T>
      <Animated.View style={{ minHeight: 54, borderRadius: R.sm + 2, borderWidth: 1.5, borderColor: error ? C.red : here ? C.green : C.edge, transitionProperty: 'borderColor', transitionDuration: 160, backgroundColor: C.card, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: S.lg, paddingRight: right ? 5 : S.md }}>
        {icon ? <Icon name={icon} size={20} color={C.muted} /> : null}
        <TextInput ref={ref} accessibilityLabel={label} placeholderTextColor={C.muted} {...rest} onFocus={(e) => { setHere(true); onFocus?.(e) }} onBlur={(e) => { setHere(false); onBlur?.(e) }} style={[{ flex: 1, minHeight: 50, paddingVertical: 0, fontFamily: FONT.medium, fontSize: F.b, color: C.ink }, style]} />
        {right}
      </Animated.View>
      {!!error ? <T semi size="s" color={C.red}>{error}</T> : !!note && <T dim size="s">{note}</T>}
    </Animated.View>
  )
}

export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={[{ backgroundColor: C.card, borderRadius: R.lg, borderWidth: 1, borderColor: C.line, padding: S.lg }, style]}>{children}</View>
)

/** A line in a card: an icon in a soft square, a title, one line under it, and what is at the end (an arrow when it opens something). */
export function Row({ icon, title, sub, right, onPress, last, danger }: { icon: Glyph; title: string; sub?: string; right?: ReactNode; onPress?: () => void; last?: boolean; danger?: boolean }) {
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} disabled={!onPress} onPress={onPress}
      style={({ pressed }) => ({ minHeight: 64, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: S.md, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ width: 42, height: 42, borderRadius: R.sm, backgroundColor: danger ? C.redSoft : C.sage, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={21} color={danger ? C.red : C.green} /></View>
      <View style={{ flex: 1 }}>
        <T semi color={danger ? C.red : C.ink}>{title}</T>
        {!!sub && <T dim size="s">{sub}</T>}
      </View>
      {right ?? (onPress ? <Icon name="caret-right" size={16} color={C.muted} /> : null)}
    </Pressable>
  )
}

export function Chip({ title, on, icon, bg, onPress, label, role = 'button' }: { title: string; on?: boolean; icon?: Glyph; bg?: string; onPress: () => void; label?: string; role?: 'button' | 'tab' | 'link' }) {
  return (
    <Press accessibilityRole={role} accessibilityLabel={label} accessibilityState={on === undefined ? undefined : { selected: on }} onPress={onPress}
      style={{ height: 44, borderRadius: 22, paddingHorizontal: S.lg, flexDirection: 'row', alignItems: 'center', gap: S.sm, backgroundColor: on ? C.ink : bg ?? C.card, borderWidth: 1, borderColor: on ? C.ink : bg ?? C.line }}>
      {icon ? <Icon name={icon} size={17} color={on ? '#FFFFFF' : C.ink} /> : null}
      <T semi size="s" color={on ? '#FFFFFF' : C.ink}>{title}</T>
    </Press>
  )
}

/** The title over a part of a screen, with the way to see more of it. */
export function Section({ title, more, onMore, style }: { title: string; more?: string; onMore?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }, style]}>
      <H size={26} head style={{ flexShrink: 1 }}>{title}</H>
      {!!more && <Pressable accessibilityRole="button" accessibilityLabel={`${more}: ${title}`} hitSlop={6} onPress={onMore} style={{ minHeight: 44, justifyContent: 'center', paddingLeft: S.md }}><T bold size="s" color={C.link}>{more}</T></Pressable>}
    </View>
  )
}

export const back = () => (router.canGoBack() ? router.back() : router.replace('/'))
/** The row at the top of a screen that was opened from another: Back, a short title, and one more button. */
export function Bar({ title, right, onBack = back, light }: { title?: string; right?: ReactNode; onBack?: () => void; light?: boolean }) {
  return (
    <View style={{ paddingTop: useSafeAreaInsets().top + S.sm, paddingHorizontal: M, paddingBottom: S.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Round icon="caret-left" label="Back" onPress={onBack} />
      {!!title && <T bold color={light ? '#FFFFFF' : C.ink}>{title}</T>}
      {right ?? <View style={{ width: 44 }} />}
    </View>
  )
}
/** The big name at the top of a screen. */
export const Title = ({ children, sub, size = 44 }: { children: string; sub?: string; size?: number }) => (
  <View style={{ gap: 6, paddingHorizontal: S.xs }}><H size={size} head>{children}</H>{!!sub && <T dim>{sub}</T>}</View>
)

/** Room to leave under a tab screen's content so the floating tab bar never covers it. */
export const useTabPad = () => TAB_BAR + Math.max(useSafeAreaInsets().bottom, 14) + S.xl
/** The bar fixed at the bottom of a screen: its main button, in reach of the thumb. */
export const Foot = ({ children }: { children: ReactNode }) => (
  <View style={{ backgroundColor: C.bg, borderTopWidth: 1, borderTopColor: C.line, paddingHorizontal: M, paddingTop: S.md, paddingBottom: Math.max(useSafeAreaInsets().bottom, S.md) + S.xs, gap: S.sm }}>{children}</View>
)

/** A panel that slides up over the screen. It closes with a tap beside it, with Back, or pulled down by its top. */
export function Sheet({ visible, onClose, title, children, full }: { visible: boolean; onClose: () => void; title?: string; children: ReactNode; full?: boolean }) {
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const [there, setThere] = useState(visible) // it stays until it has slid away
  if (visible && !there) setThere(true)
  const y = useSharedValue(height)
  useEffect(() => {
    if (!there) return
    if (visible) y.set(withSpring(0, { duration: 320, dampingRatio: 0.9 }))
    else y.set(withTiming(height, { duration: 200 }, () => { scheduleOnRN(setThere, false) }))
  }, [visible, there, height, y])
  const pull = Gesture.Pan()
    .onUpdate((e) => { y.set(Math.max(0, e.translationY)) })
    .onEnd((e) => { if (e.translationY > 110 || e.velocityY > 800) scheduleOnRN(onClose); else y.set(withSpring(0, { duration: 320, dampingRatio: 0.85, velocity: e.velocityY })) })
  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }))
  const shade = useAnimatedStyle(() => ({ opacity: interpolate(y.get(), [0, height * 0.6], [1, 0], 'clamp') }))
  if (!there) return null
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <GestureHandlerRootView style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(10,17,13,0.55)' }, shade]}><Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={{ flex: 1 }} /></Animated.View>
        <Animated.View style={[{ height: full ? '88%' : undefined, maxHeight: '90%', backgroundColor: C.bg, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingBottom: Math.max(insets.bottom, S.md) + S.xs }, panel]}>
          <GestureDetector gesture={pull}>
            <View collapsable={false} style={{ paddingTop: S.md }}>
              <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: C.edge, alignSelf: 'center', marginBottom: S.md }} />
              {!!title && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: M, paddingBottom: S.md }}><H size={32} head>{title}</H><Round icon="x" label="Close" onPress={onClose} /></View>}
            </View>
          </GestureDetector>
          {children}
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  )
}

/** A row that scrolls sideways past the screen's edges. */
export const Rail = ({ children, gap = 10 }: { children: ReactNode; gap?: number }) => (
  <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -M }} contentContainerStyle={{ gap, paddingHorizontal: M }}>{children}</ScrollView>
)

export const Skeleton = ({ height = 16, width = '100%', radius = R.sm, color = C.sage }: { height?: number; width?: number | `${number}%`; radius?: number; color?: string }) => <Breath style={{ height, width, borderRadius: radius, backgroundColor: color }} />

/** Something failed or there is nothing to show: say it, and offer the next step. */
export function Notice({ icon, title, body, children }: { icon: Glyph; title: string; body?: string; children?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', gap: S.md, paddingHorizontal: S.xl, paddingVertical: 48 }}>
      <View style={{ width: 104, height: 104, borderRadius: 34, backgroundColor: C.deep, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-6deg' }], marginBottom: S.sm }}><Icon name={icon} size={54} color={C.lime} /></View>
      <H size={34} head style={{ textAlign: 'center' }}>{title}</H>
      {!!body && <T dim style={{ textAlign: 'center' }}>{body}</T>}
      {children}
    </View>
  )
}
/** The lines under a bag or an order: what each part comes to, then the total. */
export function Sums({ rows, total }: { rows: [string, string][]; total: [string, string] }) {
  return (
    <View>
      {rows.map(([l, r]) => <View key={l} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: S.md, minHeight: 30, alignItems: 'center' }}><T dim>{l}</T><T semi style={[tabular, { flexShrink: 1, textAlign: 'right' }]}>{r}</T></View>)}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: S.sm, paddingTop: S.md, borderTopWidth: 1, borderTopColor: C.edge, borderStyle: Platform.OS === 'ios' ? 'solid' : 'dashed' }}><T bold>{total[0]}</T><Change value={amount(total[1])}><H size={34} color={C.ink} style={tabular}>{total[1]}</H></Change></View>
    </View>
  )
}

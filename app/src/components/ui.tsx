import AsyncStorage from '@react-native-async-storage/async-storage'
import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { router, useIsFocused } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState, type ReactElement, type ReactNode } from 'react'
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { discountPill, inStock, priceOf, taka, thumb, type Product, type Variant } from '@/lib/api'
import { C, F, FONT, M, R, S, TAB_BAR } from '@/lib/theme'

/**
 * The status bar for the screen on top. Screens stay mounted under each other (tabs, the stack), and the last bar
 * mounted wins, so only the focused screen may set it: `light` icons on the green field, `dark` on the pale page.
 */
export function ScreenStatusBar({ style }: { style: 'light' | 'dark' }) {
  return useIsFocused() ? <StatusBar style={style} /> : null
}

type Size = Exclude<keyof typeof F, 'hero'>
/**
 * Text in one of the five sizes. `h` (titles) is always the heaviest weight. `field` is for text on the green:
 * white, or the pale green when `dim`.
 */
export function T({ size = 'b', bold, heavy, dim, field, color, style, ...rest }: TextProps & { size?: Size; bold?: boolean; heavy?: boolean; dim?: boolean; field?: boolean; color?: string }) {
  const fontSize = (StyleSheet.flatten(style) as TextStyle | undefined)?.fontSize ?? F[size]
  const fontFamily = size === 'h' || heavy ? FONT.heavy : bold ? FONT.bold : FONT.body
  return (
    <Text
      {...rest}
      // this face's own line box is far taller than its ink; 1.28 keeps lines close without cutting Bangla marks
      style={[{ fontFamily, fontSize, lineHeight: Math.ceil(fontSize * (fontSize >= 30 ? 1.14 : 1.28)), color: color ?? (field ? (dim ? C.onField2 : C.onField) : dim ? C.ink60 : C.ink), includeFontPadding: false }, style]}
    />
  )
}

/** A panel on the page: a pale block with soft corners. No border, no shadow. */
export function Block({ children, color = C.paper, radius = R.lg, onPress, label, style, outer }: {
  children: ReactNode; color?: string; radius?: number; onPress?: () => void; label?: string; style?: StyleProp<ViewStyle>; outer?: StyleProp<ViewStyle>
}) {
  const face = [{ borderRadius: radius, backgroundColor: color, overflow: 'hidden' as const }, style]
  return onPress
    ? <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [outer, { opacity: pressed ? 0.75 : 1 }]}><View style={face}>{children}</View></Pressable>
    : <View style={outer}><View style={face}>{children}</View></View>
}

/**
 * `buy` (amber) is only for the actions that buy: Refill, Add to bag, Checkout, Place order.
 * `primary` is green on the page; `white` and `quiet` are for the green field; `soft` is a quiet panel button.
 */
type BtnProps = { title: string; testID?: string; onPress?: () => void; kind?: 'buy' | 'primary' | 'white' | 'quiet' | 'soft' | 'ghost'; loading?: boolean; disabled?: boolean; icon?: keyof typeof Ionicons.glyphMap; iconFirst?: boolean; style?: StyleProp<ViewStyle> }
export function Btn({ title, testID, onPress, kind = 'primary', loading, disabled, icon, iconFirst, style }: BtnProps) {
  const off = disabled || loading
  const bg = { buy: C.accent, primary: C.green, white: '#FFFFFF', quiet: 'rgba(255,255,255,0.18)', soft: C.paper, ghost: 'transparent' }[kind]
  const fg = { buy: C.onAccent, primary: '#FFFFFF', white: C.plank, quiet: '#FFFFFF', soft: C.ink, ghost: C.greenText }[kind]
  const glyph = !loading && icon ? <Ionicons name={icon} size={20} color={fg} /> : null
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        { minHeight: 52, paddingHorizontal: S.xl, borderRadius: R.pill, flexDirection: 'row', gap: S.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: bg, opacity: off ? 0.5 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
        style,
      ]}>
      {loading ? <ActivityIndicator color={fg} /> : null}
      {iconFirst && glyph}
      <T bold color={fg}>{title}</T>
      {!iconFirst && glyph}
    </Pressable>
  )
}

export function Field({ label, error, ...rest }: TextInputProps & { label: string; error?: string }) {
  return (
    <View style={{ gap: S.xs }}>
      <T bold size="m">{label}</T>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={C.ink60}
        {...rest}
        style={[{ minHeight: 54, borderRadius: R.md, borderWidth: 1, borderColor: error ? C.red : C.line, backgroundColor: '#FFFFFF', paddingHorizontal: S.lg, paddingVertical: S.md, fontFamily: FONT.body, fontSize: F.b, color: C.ink }, rest.style]}
      />
      {!!error && <T size="s" bold color={C.red}>{error}</T>}
    </View>
  )
}

/** Top of a tab screen: its name, on the green field or on the page. */
export function TopBar({ title, sub, field, children }: { title: string; sub?: string; field?: boolean; children?: ReactNode }) {
  const top = useSafeAreaInsets().top
  return (
    <View style={{ backgroundColor: field ? C.field : C.bg, paddingTop: top + S.md, paddingHorizontal: M, paddingBottom: S.md, gap: S.md }}>
      <View>
        <T size="h" field={field} accessibilityRole="header">{title}</T>
        {!!sub && <T size="m" dim field={field}>{sub}</T>}
      </View>
      {children}
    </View>
  )
}
/** Room to leave under a tab screen's content so the floating tab bar never covers it. */
export const useTabPad = () => TAB_BAR + useSafeAreaInsets().bottom + S.xxl

/** A niche: the white arch a product stands in, feet on the shelf. Half a capsule, standing up. */
export function Niche({ source, children, dashed, style, w = 384 }: { source?: string | null; children?: ReactNode; dashed?: boolean; style?: StyleProp<ViewStyle>; /** the width the picture is drawn at, to ask the optimizer for about that many pixels */ w?: number }) {
  return (
    <View style={[{ borderTopLeftRadius: 999, borderTopRightRadius: 999, borderBottomLeftRadius: R.md, borderBottomRightRadius: R.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' },
      dashed ? { borderWidth: 2, borderBottomWidth: 0, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.45)' } : { backgroundColor: C.well }, style]}>
      {source ? <Image source={thumb(source, w)} contentFit="contain" transition={150} style={{ width: '80%', height: '78%', marginBottom: '7%' }} /> : children}
    </View>
  )
}

/** The shelf seen from the front: full-bleed, with light on its top edge and its shadow on the wall below. */
export function Plank({ page, style }: { page?: boolean; style?: StyleProp<ViewStyle> }) {
  const shade = page ? 'rgba(18,38,27,' : 'rgba(0,0,0,'
  return (
    <View style={[{ marginHorizontal: -M }, style]}>
      <View style={{ height: 2, backgroundColor: page ? '#FFFFFF' : C.plankEdge }} />
      <View style={{ height: 10, backgroundColor: page ? C.pagePlank : C.plank }} />
      <View style={{ height: 5, backgroundColor: shade + (page ? '0.07)' : '0.16)') }} />
      <View style={{ height: 5, backgroundColor: shade + (page ? '0.03)' : '0.07)') }} />
    </View>
  )
}

const openProduct = (p: Product) => router.push({ pathname: '/product/[handle]', params: { handle: p.handle } })
const COLS = 3

/** The owner's "% off" sticker switch (Shop settings), read once a visit; off until known, as on the website. */
let pillOn: boolean | null = null
function useDiscountPill() {
  const [on, setOn] = useState(pillOn ?? false)
  useEffect(() => { if (pillOn === null) discountPill().then((v) => { pillOn = v; setOn(v) }) }, [])
  return on
}

/** "26% OFF" over a niche's top-left corner when the price is below the old one, the product is in stock and the owner shows the sticker. */
function Ribbon({ v, on }: { v?: Variant; on: boolean }) {
  const { now, was } = priceOf(v)
  if (!on || !inStock(v) || was <= now) return null
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 4, top: 6, transform: [{ rotate: '-6deg' }], backgroundColor: '#BDEB3B', borderWidth: 1.5, borderColor: C.ink, borderRadius: 10, paddingHorizontal: 6 }}>
      <T size="s" heavy color={C.ink} style={{ fontSize: 11, lineHeight: 15 }}>{Math.round(((was - now) / was) * 100)}% OFF</T>
    </View>
  )
}

/** One shelf of the shop: three products standing in niches on a plank, with price and name beneath. */
function ShelfRow({ products, pill }: { products: Product[]; pill: boolean }) {
  const cells = [...products, ...Array<Product | null>(COLS - products.length).fill(null)]
  return (
    <View>
      <View style={{ flexDirection: 'row', gap: S.md, alignItems: 'flex-end' }}>
        {cells.map((p, i) => p ? (
          <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`${p.title}, ${taka(priceOf(p.variants?.[0]).now)}`} onPress={() => openProduct(p)} style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.8 : 1 })}>
            <Niche source={p.thumbnail} style={{ aspectRatio: 1 / 1.2, borderWidth: 1, borderColor: C.line }} />
            <Ribbon v={p.variants?.[0]} on={pill} />
          </Pressable>
        ) : <View key={i} style={{ flex: 1 }} />)}
      </View>
      <Plank page />
      <View style={{ flexDirection: 'row', gap: S.md, marginTop: -S.xs }}>
        {cells.map((p, i) => {
          if (!p) return <View key={i} style={{ flex: 1 }} />
          const v = p.variants?.[0]
          const { now, was } = priceOf(v)
          return (
            <Pressable key={p.id} accessible={false} onPress={() => openProduct(p)} style={{ flex: 1 }}>
              {inStock(v)
                ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 6 }}>
                    <T heavy style={{ fontVariant: ['tabular-nums'] }}>{taka(now)}</T>
                    {was > now && <T dim size="s" style={{ textDecorationLine: 'line-through', fontVariant: ['tabular-nums'] }}>{taka(was)}</T>}
                  </View>
                )
                : <T bold dim size="m">Out of stock</T>}
              <T size="s" bold numberOfLines={2}>{p.title}</T>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

/** Products as shelves of three, on the pale page (so the posters and tiles above them stand out). Used by Shop, Search and a category. */
export function ShelfGrid({ products, header, empty, bottom = S.xxl, onRefresh, refreshing, onScrollBeginDrag, onEndReached, footer }: {
  products: Product[]; header?: ReactElement | null; empty?: ReactElement | null; bottom?: number; onRefresh?: () => void; refreshing?: boolean; onScrollBeginDrag?: () => void
  /** the end of the list is near: load the next page (Shop) */
  onEndReached?: () => void; footer?: ReactElement | null
}) {
  const pill = useDiscountPill()
  const rows = Array.from({ length: Math.ceil(products.length / COLS) }, (_, i) => products.slice(i * COLS, i * COLS + COLS))
  return (
    <FlatList
      data={rows}
      keyExtractor={(r) => r[0].id}
      style={{ backgroundColor: C.bg }}
      contentContainerStyle={{ paddingHorizontal: M, gap: S.xl, paddingBottom: bottom }}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={header ?? undefined}
      ListEmptyComponent={empty ?? undefined}
      renderItem={({ item }) => <ShelfRow products={item} pill={pill} />}
      onEndReached={onEndReached}
      onEndReachedThreshold={0.6}
      ListFooterComponent={footer ?? undefined}
      onRefresh={onRefresh}
      refreshing={!!refreshing}
      onScrollBeginDrag={onScrollBeginDrag}
    />
  )
}

/** One capsule: fewer, the number, more. At one, "fewer" becomes "remove" when `canRemove`. */
export function Stepper({ value, onChange, min = 1, max = 20, canRemove, disabled, label }: { value: number; onChange: (n: number) => void; min?: number; max?: number; canRemove?: boolean; disabled?: boolean; label: string }) {
  const atMin = value <= min
  const side = { width: 40, height: 40, alignItems: 'center' as const, justifyContent: 'center' as const }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', height: 40, borderRadius: 20, backgroundColor: 'rgba(18,38,27,0.07)', opacity: disabled ? 0.5 : 1 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={atMin && canRemove ? `Remove ${label}` : `One fewer ${label}`} hitSlop={6} disabled={disabled || (atMin && !canRemove)} onPress={() => onChange(value - 1)} style={[side, { opacity: atMin && !canRemove ? 0.3 : 1 }]}>
        <Ionicons name={atMin && canRemove ? 'trash-outline' : 'remove'} size={18} color={C.ink} />
      </Pressable>
      <T heavy size="m" style={{ minWidth: 20, textAlign: 'center', fontVariant: ['tabular-nums'] }}>{value}</T>
      <Pressable accessibilityRole="button" accessibilityLabel={`One more ${label}`} hitSlop={6} disabled={disabled || value >= max} onPress={() => onChange(value + 1)} style={[side, { opacity: value >= max ? 0.3 : 1 }]}>
        <Ionicons name="add" size={18} color={C.ink} />
      </Pressable>
    </View>
  )
}

export const Skeleton = ({ height = 16, width = '100%', radius = R.sm, field }: { height?: number; width?: number | `${number}%`; radius?: number; field?: boolean }) => (
  <View style={{ height, width, borderRadius: radius, backgroundColor: field ? 'rgba(255,255,255,0.16)' : C.paper }} />
)
/** Loading shelves: empty niches on a plank. */
export const GridSkeleton = () => (
  <View accessibilityLabel="Loading" style={{ gap: S.xl, paddingTop: S.lg }}>
    {[0, 1].map((r) => (
      <View key={r}>
        <View style={{ flexDirection: 'row', gap: S.md }}>{[0, 1, 2].map((i) => <Niche key={i} style={{ flex: 1, aspectRatio: 1 / 1.2, backgroundColor: C.paper }} />)}</View>
        <Plank page />
      </View>
    ))}
  </View>
)

/** Empty and error states: say what happened and offer the next step. */
export function Notice({ icon, title, body, field, children }: { icon: keyof typeof Ionicons.glyphMap; title: string; body?: string; field?: boolean; children?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', gap: S.md, paddingHorizontal: S.xxl, paddingVertical: S.xxxl }}>
      <Niche style={{ width: 84, height: 100, justifyContent: 'center', backgroundColor: field ? C.well : C.paper }}>
        <Ionicons name={icon} size={34} color={C.plank} />
      </Niche>
      <T size="t" heavy field={field} style={{ textAlign: 'center' }}>{title}</T>
      {!!body && <T dim field={field} style={{ textAlign: 'center' }}>{body}</T>}
      {children}
    </View>
  )
}

/** Runs an async loader. `key` says when its inputs changed; `reload` runs it again. The last result stays visible while the next one loads. */
const memo = new Map<string, { t: number; d: unknown }>()
const FRESH_MS = 5 * 60_000
/** What is saved on the phone: `{ t, d }` (when, and the data). An older save that is just the data counts as stale (t = 0). */
const entryOf = (raw: string | null) => {
  if (!raw) return undefined
  try { const v = JSON.parse(raw); return v && typeof v === 'object' && typeof v.t === 'number' && 'd' in v ? (v as { t: number; d: unknown }) : { t: 0, d: v } } catch { return undefined }
}
/**
 * Runs `fn` when the screen opens or `key` changes. With `ns`, public catalogue data is also kept (in memory and on the
 * phone): the next visit paints that at once, with no skeleton. A copy younger than `ttl` (5 minutes) is not asked for again
 * at all; an older one is replaced quietly when the fresh answer arrives. `reload()` always asks. Never use `ns` for a
 * customer's own data.
 */
export function useLoad<D>(fn: () => Promise<D>, key = '', ns?: string, ttl = FRESH_MS) {
  const [tick, setTick] = useState(0)
  const id = `${key}:${tick}`
  const ck = ns ? `kc-cache:${ns}:${key}` : undefined
  const [res, setRes] = useState<{ id: string; data?: D; error?: string; cached?: boolean }>(() => { const e = ck ? memo.get(ck) : undefined; return e ? { id: '', data: e.d as D, cached: true } : { id: '' } })
  useEffect(() => {
    let live = true
    const load = () => fn().then(
      (data) => { if (ck) { const e = { t: Date.now(), d: data }; memo.set(ck, e); AsyncStorage.setItem(ck, JSON.stringify(e)).catch(() => {}) } if (live) setRes({ id, data }) },
      (e) => live && setRes((r) => ({ id, data: r.data, error: r.cached ? undefined : e.message })),
    )
    if (!ck) { load(); return () => { live = false } }
    const saved = memo.has(ck) ? Promise.resolve(memo.get(ck)) : AsyncStorage.getItem(ck).then(entryOf).catch(() => undefined)
    saved.then((e) => {
      if (!live) return
      if (e) { memo.set(ck, e); setRes((r) => (r.id === id ? r : { ...r, data: e.d as D, cached: true })) }
      if (e && tick === 0 && Date.now() - e.t < ttl) return // fresh enough, and nobody asked to reload: no request
      load()
    })
    return () => { live = false }
    // fn is a new function on every render; id carries what it depends on
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])
  const loading = res.id !== id && !(res.cached && res.data !== undefined)
  return { data: res.data, error: loading ? undefined : res.error, loading, reload: () => setTick((t) => t + 1) }
}

import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useEffect, useState, type ReactElement, type ReactNode } from 'react'
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { inStock, priceOf, taka, type Product } from '@/lib/api'
import { C, F, FONT, M, R, S, TAB_BAR } from '@/lib/theme'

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
export function Niche({ source, children, dashed, style }: { source?: string | null; children?: ReactNode; dashed?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ borderTopLeftRadius: 999, borderTopRightRadius: 999, borderBottomLeftRadius: R.md, borderBottomRightRadius: R.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' },
      dashed ? { borderWidth: 2, borderBottomWidth: 0, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.45)' } : { backgroundColor: C.well }, style]}>
      {source ? <Image source={source} contentFit="contain" transition={150} style={{ width: '80%', height: '78%', marginBottom: '7%' }} /> : children}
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

/** One shelf of the shop: three products standing in niches on a plank, with price and name beneath. */
function ShelfRow({ products }: { products: Product[] }) {
  const cells = [...products, ...Array<Product | null>(COLS - products.length).fill(null)]
  return (
    <View>
      <View style={{ flexDirection: 'row', gap: S.md, alignItems: 'flex-end' }}>
        {cells.map((p, i) => p ? (
          <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`${p.title}, ${taka(priceOf(p.variants?.[0]).now)}`} onPress={() => openProduct(p)} style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.8 : 1 })}>
            <Niche source={p.thumbnail} style={{ aspectRatio: 1 / 1.2 }} />
          </Pressable>
        ) : <View key={i} style={{ flex: 1 }} />)}
      </View>
      <Plank />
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
                    <T field heavy style={{ fontVariant: ['tabular-nums'] }}>{taka(now)}</T>
                    {was > now && <T field dim size="s" style={{ textDecorationLine: 'line-through', fontVariant: ['tabular-nums'] }}>{taka(was)}</T>}
                  </View>
                )
                : <T field bold dim size="m">Out of stock</T>}
              <T field size="s" bold numberOfLines={2}>{p.title}</T>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

/** Products as shelves of three, on the green field. Used by Shop, Search and a category. */
export function ShelfGrid({ products, header, empty, bottom = S.xxl, onRefresh, refreshing, onScrollBeginDrag }: {
  products: Product[]; header?: ReactElement | null; empty?: ReactElement | null; bottom?: number; onRefresh?: () => void; refreshing?: boolean; onScrollBeginDrag?: () => void
}) {
  const rows = Array.from({ length: Math.ceil(products.length / COLS) }, (_, i) => products.slice(i * COLS, i * COLS + COLS))
  return (
    <FlatList
      data={rows}
      keyExtractor={(r) => r[0].id}
      style={{ backgroundColor: C.field }}
      contentContainerStyle={{ paddingHorizontal: M, gap: S.xl, paddingBottom: bottom }}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={header ?? undefined}
      ListEmptyComponent={empty ?? undefined}
      renderItem={({ item }) => <ShelfRow products={item} />}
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
        <View style={{ flexDirection: 'row', gap: S.md }}>{[0, 1, 2].map((i) => <Niche key={i} style={{ flex: 1, aspectRatio: 1 / 1.2, backgroundColor: 'rgba(255,255,255,0.16)' }} />)}</View>
        <Plank />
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
export function useLoad<D>(fn: () => Promise<D>, key = '') {
  const [tick, setTick] = useState(0)
  const id = `${key}:${tick}`
  const [res, setRes] = useState<{ id: string; data?: D; error?: string }>({ id: '' })
  useEffect(() => {
    let live = true
    fn().then((data) => live && setRes({ id, data }), (e) => live && setRes((r) => ({ id, data: r.data, error: e.message })))
    return () => { live = false }
    // fn is a new function on every render; id carries what it depends on
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])
  const loading = res.id !== id
  return { data: res.data, error: loading ? undefined : res.error, loading, reload: () => setTick((t) => t + 1) }
}

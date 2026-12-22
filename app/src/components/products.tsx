import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useEffect, useRef, useState, type ReactElement, type RefObject } from 'react'
import { FlatList, Platform, Pressable, View, type StyleProp, type ViewInstance, type ViewStyle, useWindowDimensions } from 'react-native'
import Animated from 'react-native-reanimated'
import { flyToBag } from '@/components/flight'
import { Icon } from '@/components/icon'
import { Change, useSink } from '@/components/motion'
import { say } from '@/components/toast'
import { H, Old, Rail, Round, Section, Skeleton, T, tabular, useShade } from '@/components/ui'
import { discountPill, inStock, media, priceOf, taka, thumb, type Product, type Variant } from '@/lib/api'
import { useShop } from '@/lib/store'
import { C, M, R, S } from '@/lib/theme'

export const openProduct = (handle?: string | null) => { if (handle) router.push({ pathname: '/product/[handle]', params: { handle } }) }

/** Android before 10 cannot blend pictures: there the photo keeps its white and sits on white. */
const BLEND = Platform.OS !== 'android' || Number(Platform.Version) >= 29
/** A product photo with no white around it: the photos are JPEGs on white, multiplied into the colour behind (as the website does). The parent needs `isolation: 'isolate'`, a size and a colour. */
export function Cutout({ source, w, style, fallback }: { source?: string | null; /** about how many pixels wide to ask for */ w: number; style?: StyleProp<ViewStyle>; fallback?: ReactElement | null }) {
  const [failed, setFailed] = useState(false)
  if (!source || failed) return fallback ?? null
  return (
    <View pointerEvents="none" style={[BLEND ? { mixBlendMode: 'multiply' } : { borderRadius: R.sm, overflow: 'hidden' }, style]}>
      <Image source={thumb(media(source), w)} contentFit="contain" transition={150} onError={() => setFailed(true)} style={{ flex: 1 }} />
    </View>
  )
}
/** A product photo on its pale blue square. */
export function Photo({ source, size, width, height, radius = R.md, w, inset = 0.1, style }: { source?: string | null; size?: number; width?: number | `${number}%`; height?: number; radius?: number; w?: number; inset?: number; style?: StyleProp<ViewStyle> }) {
  const pad = `${Math.round(inset * 100)}%` as const
  return (
    <View style={[{ width: size ?? width, height: size ?? height, borderRadius: radius, backgroundColor: BLEND ? C.photo : '#FFFFFF', overflow: 'hidden', isolation: 'isolate', alignItems: 'center', justifyContent: 'center' }, style]}>
      <Cutout source={source} w={w ?? (size ?? 180) * 2} style={{ position: 'absolute', left: pad, right: pad, top: pad, bottom: pad }} fallback={<Icon name="leaf" size={Math.min(40, (size ?? 90) * 0.4)} color={C.green} />} />
    </View>
  )
}

/** The owner's "% off" sticker switch (Shop settings), read once a visit; off until known, as on the website. */
let pillOn: boolean | null = null
function useDiscountPill() {
  const [on, setOn] = useState(pillOn ?? false)
  useEffect(() => { if (pillOn === null) discountPill().then((v) => { pillOn = v; setOn(v) }) }, [])
  return on
}

/** One size, in stock, no prescription: one tap may put it in the bag. Anything else is decided on its own page. */
export const oneTap = (p: Product) => (p.variants?.length ?? 0) === 1 && inStock(p.variants![0]) && String(p.metadata?.kc_restricted) !== 'true'

/** Puts a product in the bag from a list and says so; a refusal (sold out meanwhile, needs a prescription) is said too. */
export function useQuickAdd(p: Product, photo?: RefObject<ViewInstance | null>) {
  const { add } = useShop()
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false) // the plus is a tick for a moment
  useEffect(() => { if (!done) return; const t = setTimeout(() => setDone(false), 1400); return () => clearTimeout(t) }, [done])
  const go = async () => {
    if (!oneTap(p)) return openProduct(p.handle)
    setBusy(true)
    flyToBag(photo?.current ?? null, p.thumbnail) // at the tap, like the number on the bag; the tick and the words wait for the shop's yes
    try { await add(p.variants![0].id); setDone(true); say({ text: 'In your bag', bag: true }) } catch (e: any) { say({ text: e.message, bad: true }) } finally { setBusy(false) }
  }
  return { busy, done, go }
}

const Price = ({ v, size = 24 }: { v?: Variant; size?: number }) => {
  const { now, was } = priceOf(v)
  return <View><H size={size} color={C.ink} style={tabular}>{taka(now)}</H>{was > now ? <Old>{taka(was)}</Old> : null}</View>
}

/** A product in a list: photo, name (always two lines tall, so a row lines up), price, and a button that adds it. */
export function ProductCard({ p, width }: { p: Product; width?: number }) {
  const v = p.variants?.[0]
  const { now, was } = priceOf(v)
  const pill = useDiscountPill()
  const { fontScale } = useWindowDimensions() // the two fixed heights below grow with the phone's text size
  const photo = useRef<ViewInstance>(null)
  const { busy, done, go } = useQuickAdd(p, photo)
  const { press, sink } = useSink(0.98)
  const have = p.variants?.some(inStock)
  return (
    <Animated.View style={[{ width, flex: width ? undefined : 1, backgroundColor: C.card, borderRadius: R.lg, borderWidth: 1, borderColor: C.line, overflow: 'hidden' }, sink]}>
      <Pressable {...press} accessibilityRole="button" accessibilityLabel={`${p.title}, ${have ? taka(now) : 'out of stock'}`} onPress={() => openProduct(p.handle)}>
        <View ref={photo} collapsable={false}><Photo source={p.thumbnail} width="100%" height={width ? 118 : 138} radius={0} w={384} inset={0.07} /></View>
        {pill && have && was > now && <View style={{ position: 'absolute', left: 8, top: 8, height: 24, borderRadius: 12, paddingHorizontal: 9, backgroundColor: C.lime, justifyContent: 'center' }}><T bold size="xs" style={tabular}>{Math.round(((was - now) / was) * 100)}% off</T></View>}
        <View style={{ padding: S.md, paddingTop: 10, gap: S.sm }}>
          <T semi size="s" numberOfLines={2} style={{ lineHeight: 18, height: Math.ceil(36 * fontScale) }}>{p.title}</T>
          <View style={{ height: Math.ceil(46 * Math.max(1, fontScale)), justifyContent: 'center' }}>{have ? <Price v={v} /> : <T semi dim size="s">Out of stock</T>}</View>
        </View>
      </Pressable>
      {have && <View style={{ position: 'absolute', right: 10, bottom: 12 }}><Round icon={done ? 'check' : 'plus'} label={oneTap(p) ? `Add ${p.title}` : `Choose ${p.title}`} bg={C.lime} loading={busy} onPress={go} /></View>}
    </Animated.View>
  )
}

/** A product as one line: for search and short lists. `words` in the name are lit up. */
export function ProductLine({ p, words = '' }: { p: Product; words?: string }) {
  const v = p.variants?.[0]
  const { now, was } = priceOf(v)
  const photo = useRef<ViewInstance>(null)
  const { busy, done, go } = useQuickAdd(p, photo)
  const have = p.variants?.some(inStock)
  const at = words ? p.title.toLowerCase().indexOf(words.toLowerCase()) : -1
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: S.md, borderBottomWidth: 1, borderBottomColor: C.line }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${p.title}, ${have ? taka(now) : 'out of stock'}`} onPress={() => openProduct(p.handle)} style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: S.md, opacity: pressed ? 0.7 : 1 })}>
        <View ref={photo} collapsable={false}><Photo source={p.thumbnail} size={76} w={256} /></View>
        <View style={{ flex: 1, gap: 5 }}>
          <T numberOfLines={2}>{at < 0 ? p.title : <>{p.title.slice(0, at)}<T bold style={{ backgroundColor: C.lime }}>{p.title.slice(at, at + words.length)}</T>{p.title.slice(at + words.length)}</>}</T>
          {have ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}><H size={24} color={C.ink} style={tabular}>{taka(now)}</H>{was > now ? <Old>{taka(was)}</Old> : null}</View> : <T semi dim size="s">Out of stock</T>}
        </View>
      </Pressable>
      {have && <Round icon={done ? 'check' : 'plus'} label={`Add ${p.title}`} bg={C.lime} loading={busy} onPress={go} />}
    </View>
  )
}

/** A titled row of products that scrolls sideways. Nothing to show, nothing drawn. */
export function ProductRail({ title, products, more, onMore, loading }: { title: string; products: Product[]; more?: string; onMore?: () => void; loading?: boolean }) {
  if (!products.length && !loading) return null
  return (
    <View style={{ gap: S.sm }}>
      <Section title={title} more={more} onMore={onMore} />
      <Rail>{products.length ? products.map((p) => <ProductCard key={p.id} p={p} width={162} />) : [0, 1, 2].map((i) => <Skeleton key={i} width={162} height={238} radius={R.lg} />)}</Rail>
    </View>
  )
}

/** Products two in a row, with whatever stands above them. */
export function ProductGrid({ products, header, empty, footer, bottom = S.xl, onRefresh, refreshing, onEndReached, shade }: {
  products: Product[]; header?: ReactElement | null; empty?: ReactElement | null; footer?: ReactElement | null; bottom?: number; onRefresh?: () => void; refreshing?: boolean; onEndReached?: () => void; shade?: string
}) {
  const { strip, scroll } = useShade(shade)
  return (
    <View style={{ flex: 1 }}><FlatList
      {...scroll}
      data={products}
      numColumns={2}
      keyExtractor={(p) => p.id}
      columnWrapperStyle={{ gap: 10, paddingHorizontal: M }}
      contentContainerStyle={{ gap: 10, paddingBottom: bottom }}
      ListHeaderComponent={header ?? undefined}
      ListEmptyComponent={empty ?? undefined}
      ListFooterComponent={footer ?? undefined}
      // the last one of an odd list keeps its own half
      renderItem={({ item, index }) => <><ProductCard p={item} />{index === products.length - 1 && index % 2 === 0 ? <View style={{ flex: 1 }} /> : null}</>}
      onRefresh={onRefresh}
      refreshing={!!refreshing}
      onEndReached={onEndReached}
      onEndReachedThreshold={0.6}
    />{strip}</View>
  )
}
export const GridSkeleton = () => (
  <View accessibilityLabel="Loading" style={{ gap: 10, paddingHorizontal: M }}>
    {[0, 1, 2].map((r) => <View key={r} style={{ flexDirection: 'row', gap: 10 }}>{[0, 1].map((i) => <View key={i} style={{ flex: 1 }}><Skeleton height={248} radius={R.lg} /></View>)}</View>)}
  </View>
)

/** One capsule: fewer, the number, more. At one, "fewer" becomes "remove" when `canRemove`. */
export function Stepper({ value, onChange, min = 1, max = 20, canRemove, disabled, label, height = 44, width = 112 }: { value: number; onChange: (n: number) => void; min?: number; max?: number; canRemove?: boolean; disabled?: boolean; label: string; height?: number; width?: number }) {
  const atMin = value <= min
  const side = { width: 40, height, alignItems: 'center' as const, justifyContent: 'center' as const }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width, height, borderRadius: height / 2, backgroundColor: C.sage, opacity: disabled ? 0.5 : 1 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={atMin && canRemove ? `Remove ${label}` : `One fewer ${label}`} hitSlop={4} disabled={disabled || (atMin && !canRemove)} onPress={() => onChange(value - 1)} style={[side, { opacity: atMin && !canRemove ? 0.3 : 1 }]}><Icon name={atMin && canRemove ? 'trash' : 'minus'} size={16} /></Pressable>
      <Change value={value}><T bold style={[tabular, { minWidth: 20, textAlign: 'center' }]}>{value}</T></Change>
      <Pressable accessibilityRole="button" accessibilityLabel={`One more ${label}`} hitSlop={4} disabled={disabled || value >= max} onPress={() => onChange(value + 1)} style={[side, { opacity: value >= max ? 0.3 : 1 }]}><Icon name="plus" size={16} /></Pressable>
    </View>
  )
}

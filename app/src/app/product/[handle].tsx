import { useLocalSearchParams, router } from 'expo-router'
import { useRef, useState, type ReactNode } from 'react'
import { Pressable, ScrollView, Share, View, useWindowDimensions, type ViewInstance } from 'react-native'
import Animated, { FadeInDown, interpolate, useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnRN } from 'react-native-worklets'
import { Disc } from '@/components/art'
import { BagButton, openCategory } from '@/components/browse'
import { FLIGHT_MS, flyToBag } from '@/components/flight'
import { FreeDelivery } from '@/components/free-delivery'
import { Icon, type Glyph } from '@/components/icon'
import { Press, pop } from '@/components/motion'
import { Dots } from '@/components/posters'
import { Cutout, Photo, ProductRail, Stepper } from '@/components/products'
import { Btn, Card, Chip, H, Notice, Old, Round, Row, ScreenStatusBar, Sheet, Skeleton, T, back, tabular } from '@/components/ui'
import { INTIMATE, PAGE_FIELDS, SITE, inStock, intimateIds, listProducts, priceOf, taka, type Product } from '@/lib/api'
import { arrival, callShop, useDelivery } from '@/lib/shop'
import { useShop } from '@/lib/store'
import { C, M, S, TINT } from '@/lib/theme'
import { useLoad } from '@/lib/use-load'

/** A stored text as lines, without the bullets it was typed with. */
const lines = (v: unknown) => String(v || '').split('\n').map((x) => x.trim().replace(/^[-•*]\s*/, '')).filter(Boolean)
/** The product's own questions (`kc_faq`, written in the admin), only the complete ones. */
const faqOf = (v: unknown): { q: string; a: string }[] => {
  let list = v
  if (typeof v === 'string') { try { list = JSON.parse(v) } catch { list = [] } }
  return Array.isArray(list) ? list.filter((x) => x && typeof x.q === 'string' && typeof x.a === 'string' && x.q.trim() && x.a.trim()) : []
}
/** "2027-08" on the product becomes "08/2027", the way it is printed on a pack. */
const expiry = (ym: unknown) => (typeof ym === 'string' && /^\d{4}-\d{2}$/.test(ym) ? `${ym.slice(5)}/${ym.slice(0, 4)}` : '')

function Fold({ icon, title, last, start = false, children }: { icon: Glyph; title: string; last?: boolean; start?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(start)
  return (
    <View style={{ borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((o) => !o)} style={({ pressed }) => ({ minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: S.md, opacity: pressed ? 0.6 : 1 })}>
        <Icon name={icon} size={21} color={C.green} /><T bold style={{ flex: 1 }}>{title}</T><Animated.View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }], transitionProperty: 'transform', transitionDuration: 180 }}><Icon name="caret-down" size={16} color={C.muted} /></Animated.View>
      </Pressable>
      {open && <Animated.View entering={start ? undefined : FadeInDown.duration(180)} style={{ paddingBottom: S.lg, gap: S.sm }}>{children}</Animated.View>}
    </View>
  )
}
/** Several lines as a list, one as a paragraph. */
const Lines = ({ items }: { items: string[] }) => items.length === 1 ? <T dim>{items[0]}</T>
  : <>{items.map((x, i) => <View key={i} style={{ flexDirection: 'row', gap: 10 }}><T bold color={C.green}>•</T><T dim style={{ flex: 1 }}>{x}</T></View>)}</>

export default function ProductScreen() {
  const handle = String(useLocalSearchParams<{ handle: string }>().handle)
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const { add, cart } = useShop()
  // price and stock: fresh for a minute, not five
  const { data: p, loading, error, reload } = useLoad<Product | null>(() => listProducts({ handle, limit: 1 }, PAGE_FIELDS).then((r) => r.products[0] ?? null), handle, 'product2', 60_000)
  const aisle = p?.categories?.[0]
  const like = useLoad(async () => {
    if (!aisle) return []
    const [r, hide] = await Promise.all([listProducts({ category_id: aisle.id, limit: 14, order: '-created_at' }), intimateIds()])
    return r.products.filter((x) => x.handle !== handle && x.thumbnail && inStock(x.variants?.[0]) && (aisle.handle === INTIMATE || !hide.has(x.id))).slice(0, 8)
  }, aisle?.id ?? '', aisle ? 'like' : undefined)
  const delivery = useDelivery()
  const [variantId, setVariantId] = useState<string>()
  const [qty, setQty] = useState(1)
  const [photo, setPhoto] = useState(0)
  const [busy, setBusy] = useState(false)
  const [added, setAdded] = useState(0) // how many packs the last tap put in the bag
  const [told, setTold] = useState(false) // the panel that says so is open
  const picture = useRef<ViewInstance>(null)
  const [problem, setProblem] = useState('')
  const [past, setPast] = useState(false) // the photo has gone up, so the buttons need a bar behind them

  const top = (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: 0, paddingTop: insets.top + S.sm, paddingHorizontal: M, paddingBottom: S.sm, flexDirection: 'row', justifyContent: 'space-between', backgroundColor: past ? C.bg : 'transparent', borderBottomWidth: 1, borderBottomColor: past ? C.line : 'transparent' }}>
      <Round icon="caret-left" label="Back" size={48} onPress={back} />
      <View style={{ flexDirection: 'row', gap: S.sm }}>
        {!!p && <Round icon="share-network" label="Share" size={48} onPress={() => Share.share({ message: `${p.title}\n${SITE}/products/${p.handle}` }).catch(() => {})} />}
        <BagButton size={48} />
      </View>
    </View>
  )
  const stage = Math.min(width, 440) * 0.92 + insets.top
  // the photo goes up slower than the page, and grows when the page is pulled down
  const y = useSharedValue(0)
  const onScroll = useAnimatedScrollHandler((e) => { y.set(e.contentOffset.y) })
  const line = stage - 32 - insets.top - 64
  useAnimatedReaction(() => y.get() > line, (now, before) => { if (now !== before) scheduleOnRN(setPast, now) }, [line])
  const dots = useAnimatedStyle(() => ({ opacity: interpolate(y.get(), [0, 60], [1, 0], 'clamp') }))
  const drift = useAnimatedStyle(() => ({ transform: [{ translateY: interpolate(y.get(), [-200, 0, stage], [-100, 0, stage * 0.4]) }, { scale: interpolate(y.get(), [-200, 0], [1.45, 1], 'clamp') }] }))
  if (!p) return (
    <View style={{ flex: 1 }}>
      <ScreenStatusBar style="dark" />
      {loading ? <><View style={{ height: stage, backgroundColor: C.photo }} /><View style={{ marginTop: -32, borderTopLeftRadius: 32, borderTopRightRadius: 32, backgroundColor: C.bg, padding: 20, gap: S.lg }}><Skeleton height={34} width="85%" /><Skeleton height={34} width="55%" /><Skeleton height={86} radius={20} /></View></>
        : <View style={{ paddingTop: insets.top + 70 }}><Notice icon={error ? 'wifi-slash' : 'leaf'} title={error ? 'Could not load this product' : 'This product is gone'} body={error || 'It is no longer sold in the shop.'}><Btn title={error ? 'Try again' : 'See everything'} onPress={error ? reload : () => openCategory('all')} style={{ alignSelf: 'stretch' }} /></Notice></View>}
      {top}
    </View>
  )

  const variants = p.variants || []
  const v = variants.find((x) => x.id === variantId) || variants[0]
  const m = p.metadata || {}
  const { now, was } = priceOf(v, Number(m.kc_mrp) || 0)
  const images = p.images?.length ? p.images.map((i) => i.url) : p.thumbnail ? [p.thumbnail] : []
  const restricted = String(m.kc_restricted) === 'true'
  // a benefit written "Title | sentence" shows its title here (the website's `lib/util/benefit.ts`)
  const highlights = lines(m.kc_highlights).map((h) => h.split('|')[0].trim()).filter(Boolean).slice(0, 4)
  const faq = faqOf(m.kc_faq)
  const have = inStock(v)
  const most = v?.manage_inventory && !v.allow_backorder ? Math.max(1, Math.min(20, v.inventory_quantity ?? 20)) : 20
  const lasts = Number(m.kc_refill_days) || 0
  const about = lines(p.description)
  const folds = ([['drop', 'How to use', m.kc_how_to_use], ['user', 'Who can use it', m.kc_who], ['flask', 'Ingredients', m.kc_ingredients], ['warning', 'Warnings', m.kc_warnings]] as [Glyph, string, unknown][])
    .map(([icon, title, text]) => ({ icon, title, body: <Lines items={lines(text)} />, has: lines(text).length > 0 }))
  if (about.length) folds.unshift({ icon: 'book-open', title: 'About this product', body: <>{about.map((x, i) => <T key={i} dim>{x}</T>)}</>, has: true })
  if (faq.length) folds.push({ icon: 'question', title: 'Questions and answers', body: <>{faq.map((f) => <View key={f.q} style={{ gap: 2, paddingBottom: S.sm }}><T semi>{f.q}</T><T dim>{f.a}</T></View>)}</>, has: true })
  const parts = folds.filter((f) => f.has)
  const facts = [m.kc_origin && `Made in ${m.kc_origin}`, m.kc_net_qty && String(m.kc_net_qty).length < 28 && String(m.kc_net_qty), expiry(m.kc_expiry) && `Expires ${expiry(m.kc_expiry)}`].filter(Boolean) as string[]

  const toBag = async () => {
    if (!v) return
    setBusy(true); setProblem('')
    // the photo flies at the tap; the panel waits for the shop's yes, and for the photo to land
    const landed = flyToBag(picture.current, images[photo] ?? p.thumbnail).then((flew) => new Promise((done) => setTimeout(done, flew ? FLIGHT_MS + 100 : 0)))
    try { await add(v.id, qty); await landed; setAdded(qty); setQty(1); setTold(true) } catch (e: any) { setProblem(e.message) } finally { setBusy(false) }
  }

  return (
    <View style={{ flex: 1 }}>
      <ScreenStatusBar style="dark" />
      <Animated.ScrollView scrollEventThrottle={16} onScroll={onScroll} contentContainerStyle={{ paddingBottom: S.xxl }}>
        <View style={{ height: stage, backgroundColor: C.photo, overflow: 'hidden' }}>
          <Animated.View style={[{ flex: 1, backgroundColor: C.photo, isolation: 'isolate' }, drift]}>
          <View ref={picture} collapsable={false} pointerEvents="none" style={{ position: 'absolute', left: '32%', width: '36%', top: '40%', height: '36%' }} />
          <Disc size={width * 1.15} color={TINT.blue.soft} style={{ left: -width * 0.075, top: insets.top - 30 }} />
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={32} onScroll={(e) => setPhoto(Math.round(e.nativeEvent.contentOffset.x / width))} style={{ mixBlendMode: 'multiply' }}>
            {images.map((u, i) => <View key={u} accessible accessibilityRole="image" accessibilityLabel={images.length > 1 ? `${p.title}, photo ${i + 1} of ${images.length}` : p.title} style={{ width, height: stage, paddingTop: insets.top + 44, paddingBottom: 64, paddingHorizontal: 44 }}><Cutout source={u} w={828} style={{ flex: 1 }} /></View>)}
          </ScrollView>
          </Animated.View>
          <Animated.View style={[{ position: 'absolute', left: 0, right: 0, bottom: 44 }, dots]}><Dots n={images.length} at={photo} /></Animated.View>
        </View>

        <View style={{ marginTop: -32, borderTopLeftRadius: 32, borderTopRightRadius: 32, backgroundColor: C.bg, paddingHorizontal: M, paddingTop: S.xl, gap: S.xl }}>
          <View style={{ gap: S.sm, paddingHorizontal: S.xs }}>
            {!!p.collection?.title && <T bold size="s" color={C.link}>{p.collection.title}</T>}
            <H size={p.title.length > 60 ? 28 : p.title.length > 34 ? 32 : 38} head>{p.title}</H>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: S.xs }}>
              <H size={44} color={C.ink} style={tabular}>{taka(now)}</H>
              {was > now && <View><Old>{taka(was)}</Old><T bold size="s" color={C.link} style={tabular}>You save {taka(was - now)}</T></View>}
              <View style={{ marginLeft: 'auto', height: 32, borderRadius: 16, paddingHorizontal: S.md, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: have ? TINT.mint.bg : C.redSoft }}><Icon name={have ? 'check' : 'x'} size={14} color={have ? C.link : C.red} /><T bold size="s" color={have ? C.link : C.red}>{have ? 'In stock' : 'Sold out'}</T></View>
            </View>
            {highlights.length > 0 && <View style={{ gap: S.sm, marginTop: S.xs }}>{highlights.map((h) => <View key={h} style={{ flexDirection: 'row', gap: 10 }}><View style={{ paddingTop: 3 }}><Icon name="check" size={16} color={C.green} /></View><T style={{ flex: 1 }}>{h}</T></View>)}</View>}
            {facts.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm, marginTop: S.xs }}>{facts.map((x) => <View key={x} style={{ borderRadius: 14, backgroundColor: C.sage, paddingHorizontal: S.md, paddingVertical: 5 }}><T semi size="s">{x}</T></View>)}</View>}
          </View>

          {variants.length > 1 && (
            <View style={{ gap: S.sm }}>
              <T bold>Which one?</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm }}>{variants.map((x) => <Chip key={x.id} title={x.title} on={x.id === v?.id} onPress={() => { setVariantId(x.id); setQty(1) }} />)}</View>
            </View>
          )}
          {have && !restricted && most >= 3 && (
            <View style={{ gap: 10 }}>
              <T bold>How many?</T>
              <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: S.sm }}>
                {[1, 2, 3].map((n) => {
                  const on = qty === n
                  return (
                    <Press key={n} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => setQty(n)} style={{ flex: 1, height: 82, borderRadius: 20, alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: on ? C.lime : C.card, borderWidth: 1.5, borderColor: on ? C.ink : C.edge }}>
                      <T bold>{n} pack{n > 1 ? 's' : ''}</T><H size={24} color={C.ink} style={tabular}>{taka(now * n)}</H>
                    </Press>
                  )
                })}
              </View>
            </View>
          )}

          <Card style={{ paddingVertical: S.xs }}>
            <Row icon="truck" title={`Arrives ${arrival('inside')} in Dhaka`} sub={delivery ? `${taka(delivery.inside_fee)}. Outside Dhaka ${arrival('outside')}, ${taka(delivery.outside_fee)}` : `Outside Dhaka ${arrival('outside')}`} />
            <Row icon="hand-coins" title="Pay when it arrives" sub="Cash on delivery" />
            {lasts > 0 && <Row icon="clock" title={`A pack lasts about ${lasts} days`} sub="The app counts them down after your order" />}
            <Row icon="arrow-u-up-left" title="Something wrong?" sub="Ask for a return within 5 days" last />
          </Card>
          {parts.length > 0 && <Card style={{ paddingVertical: 0 }}>{parts.map((f, i) => <Fold key={f.title} icon={f.icon} title={f.title} start={i === 0} last={i === parts.length - 1}>{f.body}</Fold>)}</Card>}
          <ProductRail title="More like this" products={like.data || []} more="See all" onMore={() => aisle && openCategory(aisle.handle)} />
        </View>
      </Animated.ScrollView>

      <View style={{ backgroundColor: C.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, boxShadow: '0px -8px 28px rgba(14,40,26,0.12)', paddingHorizontal: M, paddingTop: 14, paddingBottom: Math.max(insets.bottom, S.md) + S.xs, gap: S.sm }}>
        {!!problem && <T semi size="s" color={C.red}>{problem}</T>}
        {restricted ? <><T dim size="s">This one needs a prescription, so it cannot be ordered in the app.</T><Btn title="Call the shop to order" icon="phone" onPress={callShop} /></>
          : !have ? <Btn title="Sold out" sub="See what is like it" icon="arrow-right" disabled={!aisle} onPress={() => aisle && openCategory(aisle.handle)} />
          : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Stepper value={Math.min(qty, most)} onChange={setQty} max={most} label={p.title} height={62} width={124} /><Btn testID="product-add-to-bag" title="Add to bag" sub={taka(now * qty)} icon="plus" loading={busy} onPress={toBag} style={{ flex: 1 }} /></View>}
      </View>
      {top}

      <Sheet visible={told} onClose={() => setTold(false)}>
        <View style={{ paddingHorizontal: M, gap: S.lg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Animated.View entering={pop(180)} style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={26} /></Animated.View>
            <View style={{ flex: 1, gap: S.xs }}><H size={32} head>In your bag</H><T dim size="s" numberOfLines={2}>{p.title}, {added} pack{added === 1 ? '' : 's'}</T></View>
            <Photo source={p.thumbnail} size={60} w={256} />
          </View>
          <FreeDelivery cart={cart} />
          <View style={{ gap: 10 }}>
            <Btn title="See my bag" onPress={() => { setTold(false); router.navigate('/bag') }} />
            <Btn title="Keep shopping" kind="soft" onPress={() => setTold(false)} />
          </View>
        </View>
      </Sheet>
    </View>
  )
}

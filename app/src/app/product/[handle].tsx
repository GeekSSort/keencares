import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { Platform, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Block, Btn, Niche, Notice, Plank, ScreenStatusBar, Skeleton, Stepper, T, useLoad } from '@/components/ui'
import { FIELDS, inStock, listProducts, priceOf, taka, thumb } from '@/lib/api'
import { useShop } from '@/lib/store'
import { C, M, R, S } from '@/lib/theme'

const NICHE_W = 220
const NICHE_H = 270

/** A stored text as lines: a benefit written "Title | sentence" shows its title only (the website's `lib/util/benefit.ts`). */
const lines = (v: unknown) => String(v || '').split('\n').map((x) => x.trim().replace(/^[-•*]\s*/, '')).filter(Boolean)
/** The product's own questions (`kc_faq`, written in the admin), only the complete ones. */
const faqOf = (v: unknown): { q: string; a: string }[] => {
  let list = v
  if (typeof v === 'string') { try { list = JSON.parse(v) } catch { list = [] } }
  return Array.isArray(list) ? list.filter((x) => x && typeof x.q === 'string' && typeof x.a === 'string' && x.q.trim() && x.a.trim()) : []
}

/** A fold-out row of the product page (how to use, ingredients, ...): the title always, the text when tapped. */
function Fold({ title, children, open: first = false }: { title: string; children: ReactNode; open?: boolean }) {
  const [open, setOpen] = useState(first)
  return (
    <View style={{ borderTopWidth: 0.5, borderTopColor: C.line }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((o) => !o)}
        style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: S.md }}>
        <T bold style={{ flex: 1 }}>{title}</T>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={C.ink60} />
      </Pressable>
      {open && <View style={{ paddingBottom: S.lg, gap: S.sm }}>{children}</View>}
    </View>
  )
}
/** Lines as a list when there are several, a paragraph when there is one. */
const Lines = ({ items }: { items: string[] }) => items.length === 1
  ? <T color={C.ink80}>{items[0]}</T>
  : <>{items.map((x) => <View key={x} style={{ flexDirection: 'row', gap: S.sm }}><T color={C.greenText}>•</T><T color={C.ink80} style={{ flex: 1 }}>{x}</T></View>)}</>

/** "2027-08" on the product becomes "08/2027", the way it is printed on a pack. */
const expiry = (ym: unknown) => (typeof ym === 'string' && /^\d{4}-\d{2}$/.test(ym) ? `${ym.slice(5)}/${ym.slice(0, 4)}` : '')

/**
 * One product up close. The top is the cabinet: the pack in a large niche on the shelf. Below the shelf the pale
 * page carries what it is, what it costs and how long it lasts. Add to bag floats in the thumb zone.
 */
export default function ProductScreen() {
  const { handle } = useLocalSearchParams<{ handle: string }>()
  const insets = useSafeAreaInsets()
  const { add, count } = useShop()
  const { data, loading, error, reload } = useLoad(() => listProducts({ handle, limit: 1 }, FIELDS).then((r) => r.products[0]), String(handle), 'product', 60_000) // price and stock: fresh for a minute, not five
  const [variantId, setVariantId] = useState<string>()
  const [qty, setQty] = useState(1)
  const [busy, setBusy] = useState(false)
  const [added, setAdded] = useState(false)
  const [problem, setProblem] = useState('')

  const bagButton = (
    <Pressable accessibilityRole="button" accessibilityLabel={count ? `Bag, ${count} item${count === 1 ? '' : 's'}` : 'Bag'} hitSlop={8} onPress={() => router.navigate('/bag')}
      style={{ width: 44, height: 44, borderRadius: 22, marginRight: Platform.OS === 'web' ? M : 0, backgroundColor: 'rgba(255,255,255,0.20)', alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name="bag-handle-outline" size={22} color="#FFFFFF" />
      {count > 0 && (
        <View style={{ position: 'absolute', top: -3, right: -3, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}>
          <T heavy color={C.onAccent} style={{ fontSize: 12, lineHeight: 16 }}>{count}</T>
        </View>
      )}
    </Pressable>
  )
  const header = <><ScreenStatusBar style="light" /><Stack.Screen options={{ headerRight: () => bagButton }} /></>

  if (loading && !data) return <View style={{ flex: 1, backgroundColor: C.bg }}>{header}<View style={{ height: 330 + insets.top, backgroundColor: C.field }} /><View style={{ padding: M, gap: S.lg }}><Skeleton height={34} width="80%" /><Skeleton height={24} width="40%" /></View></View>
  if (error || !data) return <View style={{ flex: 1, paddingTop: insets.top + 60, backgroundColor: C.field }}>{header}<Notice field icon="cloud-offline-outline" title="Could not load this product" body={error}><Btn title="Try again" kind="white" onPress={reload} /></Notice></View>

  const p = data
  const variants = p.variants || []
  const v = variants.find((x) => x.id === variantId) || variants[0]
  const { now, was } = priceOf(v)
  const images = p.images?.length ? p.images.map((i) => i.url) : p.thumbnail ? [p.thumbnail] : []
  const m = p.metadata || {}
  const restricted = m.kc_restricted === true || m.kc_restricted === 'true'
  const highlights = lines(m.kc_highlights).map((h) => h.split('|')[0].trim()).filter(Boolean)
  // the page sections the website shows, each only when the product has it
  const sections = ([['How to use', m.kc_how_to_use], ['Who can use it', m.kc_who], ['Ingredients', m.kc_ingredients], ['Warnings', m.kc_warnings]] as const)
    .map(([title, v]) => [title, lines(v)] as const).filter(([, l]) => l.length)
  const faq = faqOf(m.kc_faq)
  const available = inStock(v) && !restricted
  const lasts = Number(m.kc_refill_days) || 0
  // short facts, each a row: only the ones this product has
  const facts = [
    [m.kc_origin ? `Original, made in ${m.kc_origin}` : 'Original product', expiry(m.kc_expiry) ? `Expires ${expiry(m.kc_expiry)}` : ''],
    [inStock(v) ? 'In stock, ready to ship' : 'Out of stock', m.kc_net_qty ? String(m.kc_net_qty) : ''],
    ['Cash on delivery', 'Pay when it arrives'],
  ]

  const toBag = async () => {
    if (!v) return
    setBusy(true)
    setProblem('')
    try { await add(v.id, qty); setAdded(true) } catch (e: any) { setProblem(e.message) } finally { setBusy(false) }
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {header}
      <ScrollView contentContainerStyle={{ paddingBottom: 120 + insets.bottom }}>
        <View style={{ backgroundColor: C.field, paddingTop: insets.top + 56, alignItems: 'center' }}>
          <Niche style={{ width: NICHE_W, height: NICHE_H }}>
            <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={{ width: NICHE_W }}>
              {images.map((u) => <View key={u} style={{ width: NICHE_W, height: NICHE_H, alignItems: 'center', justifyContent: 'flex-end' }}><Image source={thumb(u, 750)} contentFit="contain" transition={150} accessibilityLabel={p.title} style={{ width: '78%', height: '74%', marginBottom: '8%' }} /></View>)}
            </ScrollView>
          </Niche>
          {images.length > 1 && <T field dim size="s" style={{ position: 'absolute', right: M, bottom: S.md }}>{images.length} photos, swipe</T>}
        </View>
        <Plank style={{ marginHorizontal: 0 }} />

        <View style={{ paddingHorizontal: M, paddingTop: S.md, gap: S.xl }}>
          <View>
            {/* shop titles are long (brand, name, strength, count): a short one gets the title size, a long one a step down */}
            {p.title.length <= 28 ? <T size="h">{p.title}</T> : <T size="t" heavy>{p.title}</T>}
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: S.md }}>
              <T size="t" heavy style={{ fontVariant: ['tabular-nums'] }}>{taka(now)}</T>
              {was > now && <T dim size="m" style={{ textDecorationLine: 'line-through', fontVariant: ['tabular-nums'] }}>{taka(was)}</T>}
              {was > now && <T size="s" bold color={C.greenText} style={{ marginLeft: 'auto' }}>You save {taka(was - now)}</T>}
            </View>
          </View>

          {variants.length > 1 && (
            <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm }}>
              {variants.map((x) => {
                const on = x.id === v?.id
                return (
                  <Pressable key={x.id} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => { setVariantId(x.id); setAdded(false) }}
                    style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: S.lg, borderRadius: R.pill, backgroundColor: on ? C.green : C.paper }}>
                    <T bold color={on ? '#FFFFFF' : C.ink}>{x.title}</T>
                  </Pressable>
                )
              })}
            </View>
          )}

          {lasts > 0 && (
            <Block style={{ flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 14, paddingHorizontal: S.lg }}>
              <T size="h" color={C.greenText} style={{ fontVariant: ['tabular-nums'] }}>{lasts}</T>
              <View style={{ flex: 1 }}>
                <T bold size="m">days on your shelf</T>
                <T dim size="s">We count down from your order, so you know when to buy again.</T>
              </View>
            </Block>
          )}

          <View>
            {facts.map(([left, right], i) => (
              <View key={left} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: S.lg, paddingVertical: 10, borderTopWidth: i ? 0.5 : 0, borderTopColor: C.line }}>
                <T size="m" color={left === 'Out of stock' ? C.red : C.ink}>{left}</T>
                {!!right && <T size="m" dim>{right}</T>}
              </View>
            ))}
          </View>

          {highlights.length > 0 && (
            <View style={{ gap: S.sm }}>
              {highlights.map((h) => (
                <View key={h} style={{ flexDirection: 'row', gap: S.sm }}>
                  <Ionicons name="checkmark-circle" size={22} color={C.green} />
                  <T style={{ flex: 1 }}>{h}</T>
                </View>
              ))}
            </View>
          )}
          {!!p.description && (
            <View style={{ gap: S.sm }}>
              <T size="t" heavy>About this product</T>
              <T color={C.ink80}>{p.description}</T>
            </View>
          )}
          {sections.length > 0 && (
            <View style={{ borderBottomWidth: 0.5, borderBottomColor: C.line }}>
              {sections.map(([title, l], i) => <Fold key={title} title={title} open={i === 0}><Lines items={[...l]} /></Fold>)}
            </View>
          )}
          {faq.length > 0 && (
            <View style={{ gap: S.sm }}>
              <T size="t" heavy>Questions about this product</T>
              <View style={{ borderBottomWidth: 0.5, borderBottomColor: C.line }}>
                {faq.map((f) => <Fold key={f.q} title={f.q}><T color={C.ink80}>{f.a}</T></Fold>)}
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* the buy bar floats over the page, in the thumb zone */}
      <View style={{ position: 'absolute', left: M, right: M, bottom: Math.max(insets.bottom, S.md) }}>
        {!!problem && <T size="s" bold color={C.red} style={{ marginBottom: S.sm }}>{problem}</T>}
        <View style={{ minHeight: 64, borderRadius: 32, backgroundColor: 'rgba(255,255,255,0.94)', padding: 6, flexDirection: 'row', alignItems: 'center', gap: 10, shadowColor: '#12261B', shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 8 }}>
          {restricted ? (
            <T dim size="m" style={{ flex: 1, paddingHorizontal: S.md }}>This item needs a prescription and cannot be ordered in the app. Please call us to order.</T>
          ) : added ? (
            <>
              <Btn title="Keep shopping" kind="soft" style={{ flex: 1, paddingHorizontal: S.md }} onPress={() => router.back()} />
              <Btn title={`View bag (${count})`} kind="buy" style={{ flex: 1, paddingHorizontal: S.md }} onPress={() => router.navigate('/bag')} />
            </>
          ) : (
            <>
              {available && <Stepper value={qty} onChange={setQty} label={p.title} />}
              <Btn testID="product-add-to-bag" title={available ? `Add to bag · ${taka(now * qty)}` : 'Out of stock'} kind={available ? 'buy' : 'soft'} disabled={!available} loading={busy} style={{ flex: 1, paddingHorizontal: S.md }} onPress={toBag} />
            </>
          )}
        </View>
      </View>
    </View>
  )
}

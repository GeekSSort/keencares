import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native'
import { Btn, GridSkeleton, Notice, ScreenStatusBar, ShelfGrid, T, TopBar, useLoad, useTabPad } from '@/components/ui'
import { aisleIds, getHome, inStock, intimateIds, listBanners, listCategories, listProducts, media, prefetch, priceOf, thumb, type Product } from '@/lib/api'
import { Posters, openLink } from '@/components/posters'
import { Tiles } from '@/components/tiles'
import { C, M, S } from '@/lib/theme'

/** Products per page of an aisle; the next page loads as the end of the list comes near. */
const PAGE = 60

/** Every product in the shop, 100 at a time (for "On sale", which the server cannot filter). Stops at 1,000. */
async function allProducts() {
  const out: Product[] = []
  for (let offset = 0; offset < 1000; offset += 100) {
    const r = await listProducts({ limit: 100, offset })
    out.push(...r.products)
    if (out.length >= r.count || !r.products.length) break
  }
  return out
}

/** The shop: aisles to pick along the top, and the products of the chosen aisle standing on shelves of three. */
export default function Shop() {
  const pad = useTabPad()
  const cats = useLoad(listCategories, '', 'cats')
  // the seasonal aisle: the products tagged `winter` in the admin, the same ones as the website's Winter care shelf
  const winter = useLoad(() => getHome().then((h) => h.winter_tag_id ?? ''), '', 'winter-tag')
  // up to three text pills from admin Banners (slot "menu pill"): a label and where it goes
  const banners = useLoad(listBanners, '', 'posters').data
  const pills = banners?.filter((b) => b.placement === 'pill').slice(0, 3) ?? []
  const [aisle, setAisle] = useState('') // '' = everything
  // intimate products (Sexual Wellness) stay out of the mixed lists and show on their own shelf, as on the website
  const [intimate, setIntimate] = useState<Set<string>>(new Set())
  useEffect(() => { intimateIds().then(setIntimate) }, [])
  const mixed = aisle === '' || aisle === 'sale'
  // a category's shelf holds its subcategories' products too
  const where = aisle === 'winter' ? { tag_id: winter.data } : aisle && aisle !== 'sale' ? { category_id: aisleIds(cats.data?.find((c) => c.id === aisle)) } : {}
  const key = `${aisle}:${(where as any).category_id?.join(',') ?? ''}`
  const { data, loading, error, reload } = useLoad(() => aisle === 'sale'
    // "On sale": the products whose price is below the old one (there is no such filter on the server), from the whole shop
    ? allProducts().then((all) => { const products = all.filter((p) => { const { now, was } = priceOf(p.variants?.[0]); return was > now && inStock(p.variants?.[0]) }); return { products, count: products.length } })
    : listProducts({ ...where, limit: PAGE }), key, 'shop')
  // the next pages of a long aisle, added as the end of the list comes near
  const [more, setMore] = useState<{ key: string; products: Product[]; busy: boolean }>({ key: '', products: [], busy: false })
  const extra = more.key === key ? more.products : []
  const loaded = (data?.products.length ?? 0) + extra.length
  const busyMore = useRef(false)
  const loadMore = () => {
    if (aisle === 'sale' || !data || loaded >= data.count || busyMore.current) return
    busyMore.current = true
    setMore({ key, products: extra, busy: true })
    listProducts({ ...where, limit: PAGE, offset: loaded })
      .then((r) => setMore((m) => ({ key, products: [...(m.key === key ? m.products : []), ...r.products], busy: false })), () => setMore((m) => ({ ...m, busy: false })))
      .finally(() => { busyMore.current = false })
  }
  const shown = [...(data?.products || []), ...extra].filter((p) => !mixed || !intimate.has(p.id))
  // warm the picture cache for what is about to scroll into view: the products beyond the first screen, and every banner picture
  useEffect(() => { prefetch((data?.products || []).slice(9, 27).map((p) => thumb(p.thumbnail, 384))) }, [data])
  // pull to refresh starts the aisle again from its first page
  const refresh = () => { setMore({ key: '', products: [], busy: false }); reload() }
  useEffect(() => {
    prefetch((banners || []).filter((b) => b.placement !== 'pill').map((b) => thumb(media(b.image_mobile || b.image), b.placement === 'app' || b.placement === 'after_hero' ? 1080 : 384)))
  }, [banners])
  const head = [{ id: '', name: 'All' }, ...(winter.data ? [{ id: 'winter', name: 'Winter' }] : []), { id: 'sale', name: 'On sale' }]
  const pill = (c: { id: string; name: string }) => {
    const on = c.id === aisle
    // Winter is a promo pill: lime with ink text (the brand's one bright accent), even when not selected
    const lime = c.id === 'winter' || c.id === 'sale'
    return (
      <Pressable key={c.id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setAisle(c.id)}
        style={{ height: 44, paddingHorizontal: 14, borderRadius: 22, justifyContent: 'center', backgroundColor: on ? C.ink : lime ? '#BDEB3B' : C.paper }}>
        <T bold color={on ? '#FFFFFF' : C.ink}>{c.name}</T>
      </Pressable>
    )
  }
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenStatusBar style="dark" />
      <TopBar title="Shop">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" style={{ marginHorizontal: -M }} contentContainerStyle={{ paddingHorizontal: M, gap: 6 }}>
          {head.map(pill)}
          {/* the pills set in admin Banners come right after Winter: a label and where it goes */}
          {pills.map((b) => (
            <Pressable key={b.id} accessibilityRole="link" onPress={() => openLink(b.link)}
              style={{ height: 44, paddingHorizontal: 14, borderRadius: 22, justifyContent: 'center', backgroundColor: '#BDEB3B' }}>
              <T bold color={C.ink}>{b.title}</T>
            </Pressable>
          ))}
          {(cats.data || []).map(pill)}
        </ScrollView>
      </TopBar>
      <ShelfGrid
        products={shown}
        header={(
          <View style={{ marginBottom: S.lg, gap: S.md }}>
            <Posters />
            <Tiles slot="deals" title="Deals you cannot miss" />
            <Tiles slot="offers" title="Limited time offers" />
            <Tiles slot="concerns" title="Shop by concern" />
          </View>
        )}
        bottom={pad}
        onRefresh={refresh}
        onEndReached={loadMore}
        footer={more.key === key && more.busy ? <ActivityIndicator color={C.green} style={{ marginVertical: S.lg }} /> : null}
        refreshing={loading && !!data}
        empty={loading ? <GridSkeleton /> : error
          ? <Notice icon="cloud-offline-outline" title="Could not load the shop" body={error}><Btn title="Try again" onPress={reload} /></Notice>
          : <Notice icon="leaf-outline" title="Nothing here yet" body="New products are added often. Check back soon." />}
      />
    </View>
  )
}

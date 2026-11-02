import { useEffect, useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { Btn, GridSkeleton, Notice, ScreenStatusBar, ShelfGrid, T, TopBar, useLoad, useTabPad } from '@/components/ui'
import { getHome, inStock, listBanners, listCategories, listProducts, media, prefetch, priceOf, thumb } from '@/lib/api'
import { Posters, openLink } from '@/components/posters'
import { Tiles } from '@/components/tiles'
import { C, M, S } from '@/lib/theme'

/** The shop: aisles to pick along the top, and the products of the chosen aisle standing on shelves of three. */
export default function Shop() {
  const pad = useTabPad()
  const cats = useLoad(listCategories, '', 'cats')
  // the seasonal aisle: the products tagged `winter` in the admin, the same ones as the website's Winter care shelf
  const winter = useLoad(() => getHome().then((h) => h.winter_tag_id ?? ''), '', 'winter-tag')
  // up to three text pills from admin Banners (slot "menu pill"): a label and where it goes
  const banners = useLoad(listBanners, '', 'posters').data
  const extra = banners?.filter((b) => b.placement === 'pill').slice(0, 3) ?? []
  const [aisle, setAisle] = useState('') // '' = everything
  // ponytail: one page of 60 per aisle; add paging when an aisle outgrows it
  const { data, loading, error, reload } = useLoad(() => aisle === 'sale'
    // "On sale": the products whose price is below the old one (there is no such filter on the server)
    ? listProducts({ limit: 100 }).then((r) => { const products = r.products.filter((p) => { const { now, was } = priceOf(p.variants?.[0]); return was > now && inStock(p.variants?.[0]) }); return { ...r, products, count: products.length } })
    : listProducts({ ...(aisle === 'winter' ? { tag_id: winter.data } : { category_id: aisle || undefined }), limit: 60 }), aisle, 'shop')
  // warm the picture cache for what is about to scroll into view: the products beyond the first screen, and every banner picture
  useEffect(() => { prefetch((data?.products || []).slice(9, 27).map((p) => thumb(p.thumbnail, 384))) }, [data])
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
          {extra.map((b) => (
            <Pressable key={b.id} accessibilityRole="link" onPress={() => openLink(b.link)}
              style={{ height: 44, paddingHorizontal: 14, borderRadius: 22, justifyContent: 'center', backgroundColor: '#BDEB3B' }}>
              <T bold color={C.ink}>{b.title}</T>
            </Pressable>
          ))}
          {(cats.data || []).map(pill)}
        </ScrollView>
      </TopBar>
      <ShelfGrid
        products={data?.products || []}
        header={(
          <View style={{ marginBottom: S.lg, gap: S.md }}>
            <Posters />
            <Tiles slot="deals" title="Deals you cannot miss" />
            <Tiles slot="offers" title="Limited time offers" />
            <Tiles slot="concerns" title="Shop by concern" />
          </View>
        )}
        bottom={pad}
        onRefresh={reload}
        refreshing={loading && !!data}
        empty={loading ? <GridSkeleton /> : error
          ? <Notice icon="cloud-offline-outline" title="Could not load the shop" body={error}><Btn title="Try again" onPress={reload} /></Notice>
          : <Notice icon="leaf-outline" title="Nothing here yet" body="New products are added often. Check back soon." />}
      />
    </View>
  )
}

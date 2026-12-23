import { Image } from 'expo-image'
import { router } from 'expo-router'
import { RefreshControl, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CategoryTile, Promo, SearchPill, openCategory } from '@/components/browse'
import { Icon, type Glyph } from '@/components/icon'
import { Posters, openLink } from '@/components/posters'
import { ProductRail } from '@/components/products'
import { RunningLow } from '@/components/shelf-card'
import { Tiles } from '@/components/tiles'
import { Btn, Chip, Notice, Rail, Round, ScreenStatusBar, Scroller, Section, Skeleton, T, useTabPad } from '@/components/ui'
import { INTIMATE, aisleIds, getHome, intimateIds, inStock, listBanners, listCategories, listProducts, taka } from '@/lib/api'
import { newest, saleRow } from '@/lib/catalog'
import { callShop, useDelivery } from '@/lib/shop'
import { C, M, R, S } from '@/lib/theme'
import { useLoad } from '@/lib/use-load'

/** The first products of one category that may be bought now, for a row on Home. */
const rowOf = async (handle: string) => {
  const c = (await listCategories()).find((x) => x.handle === handle)
  if (!c) return []
  const [r, hide] = await Promise.all([listProducts({ category_id: aisleIds(c), limit: 14, order: '-created_at' }), intimateIds()])
  return r.products.filter((p) => p.thumbnail && inStock(p.variants?.[0]) && !hide.has(p.id)).slice(0, 8)
}

export default function Home() {
  const top = useSafeAreaInsets().top
  const pad = useTabPad()
  const cats = useLoad(listCategories, '', 'cats')
  const winter = useLoad(() => getHome().then((h) => h.winter_tag_id ?? ''), '', 'winter-tag')
  const banners = useLoad(listBanners, '', 'posters')
  const fresh = useLoad(newest, '', 'newest')
  const offers = useLoad(saleRow, '', 'sale-row')
  const skin = useLoad(() => rowOf('beauty'), 'beauty', 'row')
  const vitamins = useLoad(() => rowOf('supplements'), 'supplements', 'row')
  const delivery = useDelivery()

  const tiles = (cats.data || []).filter((c) => c.handle !== INTIMATE).slice(0, 8)
  const by = (handle: string) => cats.data?.find((c) => c.handle === handle)
  const sale = offers.data || []
  const news = (fresh.data || []).filter((p) => !sale.some((x) => x.id === p.id)).slice(0, 10)
  const pills = (banners.data || []).filter((b) => b.placement === 'pill').slice(0, 3)
  const promises: [Glyph, string][] = [['seal-check', '100%\noriginal'], ['hand-coins', 'Cash on\ndelivery'], ['truck', delivery?.free_over ? `Free over\n${taka(delivery.free_over)}` : 'All over\nBangladesh']]
  const refresh = () => { cats.reload(); offers.reload(); fresh.reload(); skin.reload(); vitamins.reload() }

  return (
    <View style={{ flex: 1 }}>
      <ScreenStatusBar style="dark" />
      <Scroller contentContainerStyle={{ paddingTop: top + S.sm, paddingHorizontal: M, paddingBottom: pad, gap: S.xl }} refreshControl={<RefreshControl refreshing={fresh.loading && !!fresh.data} onRefresh={refresh} tintColor={C.green} colors={[C.green]} progressViewOffset={top} />}>
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 48, paddingHorizontal: S.xs }}>
            <Image source={require('../../../assets/images/logo.png')} contentFit="contain" accessibilityLabel="KeenCares" style={{ width: 148, height: 42 }} />
            <Round icon="phone" label="Call the shop" onPress={callShop} />
          </View>
          <SearchPill />
          <Rail gap={S.sm}>
            {!!winter.data && <Chip title="Winter care" icon="sparkle" bg={C.lime} role="link" onPress={() => openCategory('winter')} />}
            <Chip title="On sale" icon="tag" bg={C.lime} role="link" onPress={() => openCategory('sale')} />
            {pills.map((b) => <Chip key={b.id} title={b.title} bg={C.lime} role="link" onPress={() => openLink(b.link)} />)}
            <Chip title="Everything" role="link" onPress={() => openCategory('all')} />
          </Rail>
          <Posters instead={<Promo c={by('beauty')} title="Skincare you can trust" action="Shop beauty" height={196} />} />
        </View>

        <RunningLow />

        <View style={{ gap: S.sm }}>
          <Section title="Shop by category" more="See all" onMore={() => router.navigate('/categories')} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14 }}>
            {tiles.length ? tiles.map((c, i) => <CategoryTile key={c.id} c={c} i={i} />) : cats.error ? null : Array.from({ length: 8 }, (_, i) => <Skeleton key={i} width="23%" height={76} radius={R.lg} />)}
            {/* a last row that is not full keeps its tiles to the left */}
            {tiles.length % 4 ? Array.from({ length: 4 - (tiles.length % 4) }, (_, i) => <View key={`gap-${i}`} style={{ width: '23%' }} />) : null}
          </View>
        </View>

        {!!fresh.error && !fresh.data && <Notice icon="wifi-slash" title="The shop did not load" body={fresh.error}><Btn title="Try again" onPress={refresh} style={{ alignSelf: 'stretch' }} /></Notice>}
        <ProductRail title="On sale now" products={sale} loading={offers.loading} more="See all" onMore={() => openCategory('sale')} />
        <Tiles slot="deals" title="Deals you cannot miss" />

        <View style={{ flexDirection: 'row', gap: S.sm }}>
          {promises.map(([icon, text]) => (
            <View key={icon} style={{ flex: 1, borderRadius: 20, backgroundColor: C.sage, paddingVertical: 14, paddingHorizontal: S.sm, alignItems: 'center', gap: 6 }}>
              <Icon name={icon} size={28} color={C.green} /><T semi size="s" style={{ textAlign: 'center', lineHeight: 18 }}>{text}</T>
            </View>
          ))}
        </View>

        <ProductRail title="New in" products={news} loading={fresh.loading} more="See all" onMore={() => openCategory('all')} />
        <Tiles slot="offers" title="Limited time offers" />
        <ProductRail title="For your skin" products={skin.data || []} loading={skin.loading} more="See all" onMore={() => openCategory('beauty')} />
        <Promo c={by('baby-mom')} title="Gentle care for babies" action="Shop baby" />
        <ProductRail title="Vitamins and supplements" products={vitamins.data || []} loading={vitamins.loading} more="See all" onMore={() => openCategory('supplements')} />
        <Tiles slot="concerns" title="Shop by concern" />
        <Btn title="See everything" onPress={() => openCategory('all')} />
      </Scroller>
    </View>
  )
}

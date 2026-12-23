import { router, useLocalSearchParams } from 'expo-router'
import { useRef, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Disc } from '@/components/art'
import { BagButton } from '@/components/browse'
import { Icon } from '@/components/icon'
import { Cutout, GridSkeleton, ProductGrid } from '@/components/products'
import { Btn, H, Notice, Round, ScreenStatusBar, T, back } from '@/components/ui'
import { INTIMATE, listCategories, type Product } from '@/lib/api'
import { LISTS, pageOf } from '@/lib/catalog'
import { C, M, S, TINT, tintOf } from '@/lib/theme'
import { useLoad } from '@/lib/use-load'

/** One category, or one of the shop's own lists (everything, on sale, winter): its colour at the top, its products two in a row, the next page as the end comes near. */
export default function Category() {
  const handle = String(useLocalSearchParams<{ handle: string }>().handle)
  const insets = useSafeAreaInsets()
  const first = useLoad(() => pageOf(handle), handle, 'list')
  const cats = useLoad(listCategories, '', 'cats')
  const [more, setMore] = useState<{ products: Product[]; seen: number; busy: boolean }>({ products: [], seen: 0, busy: false })
  const asking = useRef(false)
  const category = cats.data?.find((c) => c.handle === handle) ?? first.data?.category
  const seen = more.seen || first.data?.seen || 0

  const next = () => {
    if (!first.data || seen >= first.data.count || asking.current) return
    asking.current = true
    setMore((m) => ({ ...m, busy: true }))
    pageOf(handle, seen).then((r) => setMore((m) => ({ products: [...m.products, ...r.products], seen: r.seen, busy: false })), () => setMore((m) => ({ ...m, busy: false }))).finally(() => { asking.current = false })
  }
  const refresh = () => { setMore({ products: [], seen: 0, busy: false }); first.reload() }
  const products = [...(first.data?.products || []), ...more.products]
  const tint = category ? tintOf(handle) : handle === 'sale' ? TINT.peach : handle === 'winter' ? TINT.blue : TINT.mint
  const intimate = handle === INTIMATE
  const count = first.data ? (seen >= first.data.count ? products.length : first.data.count) : 0
  const picture = intimate ? null : category?.image ?? products.find((p) => p.thumbnail)?.thumbnail

  const head = (
    <View style={{ backgroundColor: tint.bg, borderBottomLeftRadius: 30, borderBottomRightRadius: 30, overflow: 'hidden', isolation: 'isolate', paddingTop: insets.top + S.sm, paddingHorizontal: M, paddingBottom: S.xl, marginBottom: S.sm }}>
      <Disc size={260} color={tint.soft} style={{ right: -56, top: -10 }} />
      {intimate ? <View style={{ position: 'absolute', right: 40, bottom: 34 }}><Icon name="heart" size={64} color="#8A3B62" /></View> : <Cutout source={picture} w={384} style={{ position: 'absolute', right: 12, bottom: 12, width: 132, height: 118 }} />}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Round icon="caret-left" label="Back" onPress={back} />
        <View style={{ flexDirection: 'row', gap: S.sm }}><Round icon="magnifying-glass" label="Search" onPress={() => router.push('/search')} /><BagButton /></View>
      </View>
      <View style={{ width: '62%', minHeight: 84, justifyContent: 'flex-end', gap: S.xs, marginTop: S.xl, paddingLeft: S.xs }}>
        <H size={44} head>{category?.name ?? LISTS[handle] ?? 'Category'}</H>
        <T>{first.data ? `${count} product${count === 1 ? '' : 's'}` : ' '}</T>
      </View>
    </View>
  )
  return (
    <View style={{ flex: 1 }}>
      <ScreenStatusBar style="dark" />
      <ProductGrid products={products} header={head} shade={tint.bg} bottom={insets.bottom + S.xxl} onRefresh={refresh} refreshing={first.loading && !!first.data} onEndReached={next}
        footer={more.busy ? <ActivityIndicator color={C.green} style={{ marginVertical: S.lg }} /> : null}
        empty={first.loading ? <GridSkeleton /> : first.error
          ? <Notice icon="wifi-slash" title="Could not load these" body={first.error}><Btn title="Try again" onPress={first.reload} style={{ alignSelf: 'stretch' }} /></Notice>
          : <Notice icon="leaf" title="Nothing here yet" body="New products are added often."><Btn title="See everything" onPress={() => router.replace({ pathname: '/category/[handle]', params: { handle: 'all' } })} style={{ alignSelf: 'stretch' }} /></Notice>} />
    </View>
  )
}

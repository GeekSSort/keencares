import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { FlatList, Linking, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { HeroCarousel } from '@/components/hero-carousel'
import { Btn, GridSkeleton, Notice, ProductCard, T, useLoad, useTabPad } from '@/components/ui'
import { listBanners, listCategories, listProducts } from '@/lib/api'
import { BORDER, C, R, S, TINTS } from '@/lib/theme'

const PHONE = process.env.EXPO_PUBLIC_SUPPORT_PHONE

export default function Home() {
  const top = useSafeAreaInsets().top
  const pad = useTabPad()
  const products = useLoad(() => listProducts({ limit: 12 }))
  const cats = useLoad(listCategories)
  const banners = useLoad(listBanners)

  const header = (
    <View style={{ gap: S.xl, paddingBottom: S.sm }}>
      <View style={{ paddingTop: top + S.sm, paddingHorizontal: S.lg, gap: S.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Image source={require('@/assets/images/logo.png')} contentFit="contain" accessibilityLabel="KeenCares" style={{ width: 141, height: 40 }} />
          {!!PHONE && (
            <Pressable accessibilityRole="button" accessibilityLabel="Call KeenCares" hitSlop={12} onPress={() => Linking.openURL(`tel:${PHONE}`)}>
              <Ionicons name="call-outline" size={24} color={C.ink} />
            </Pressable>
          )}
        </View>
        <Pressable accessibilityRole="search" accessibilityLabel="Search products" onPress={() => router.navigate('/search')}
          style={{ minHeight: 56, borderRadius: R.pill, borderWidth: BORDER, borderColor: C.ink, backgroundColor: C.bg, flexDirection: 'row', alignItems: 'center', paddingLeft: S.xl, paddingRight: 6 }}>
          <T dim style={{ flex: 1 }}>Search vitamin D, sunscreen...</T>
          <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="search" size={20} color="#FFFFFF" />
          </View>
        </Pressable>
      </View>

      <HeroCarousel products={products.data?.products || []} banners={banners.data || []} />

      {!!cats.data?.length && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.lg, paddingHorizontal: S.lg }}>
          {cats.data.map((c, i) => (
            <Pressable key={c.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/category/[handle]', params: { handle: c.handle, id: c.id, name: c.name } })}
              style={({ pressed }) => ({ width: 84, alignItems: 'center', gap: S.sm, opacity: pressed ? 0.7 : 1 })}>
              <View style={{ width: 76, height: 76, borderRadius: 38, borderWidth: BORDER, borderColor: C.ink, backgroundColor: TINTS[i % TINTS.length], alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                {!!c.image && <View style={{ mixBlendMode: 'multiply' }}><Image source={c.image} contentFit="contain" style={{ width: 48, height: 48 }} /></View>}
              </View>
              <T size="s" bold numberOfLines={2} style={{ textAlign: 'center' }}>{c.name}</T>
            </Pressable>
          ))}
        </ScrollView>
      )}
      <T size="h" style={{ textAlign: 'center' }}>Best sellers</T>
    </View>
  )

  return (
    <FlatList
      data={products.data?.products || []}
      keyExtractor={(p) => p.id}
      numColumns={2}
      ListHeaderComponent={header}
      columnWrapperStyle={{ gap: S.md, paddingHorizontal: S.lg }}
      contentContainerStyle={{ gap: S.xl, paddingBottom: pad }}
      renderItem={({ item, index }) => <ProductCard product={item} index={index} />}
      onRefresh={products.reload}
      refreshing={products.loading && !!products.data}
      ListEmptyComponent={
        products.loading ? <GridSkeleton /> : (
          <Notice icon="cloud-offline-outline" title="Could not load the shop" body={products.error}>
            <Btn title="Try again" kind="soft" onPress={products.reload} />
          </Notice>
        )
      }
    />
  )
}

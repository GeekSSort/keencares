import { Stack, useLocalSearchParams } from 'expo-router'
import { FlatList, View } from 'react-native'
import { Btn, GridSkeleton, Notice, ProductCard, T, useLoad } from '@/components/ui'
import { listProducts } from '@/lib/api'
import { S } from '@/lib/theme'

export default function Category() {
  const { id, name } = useLocalSearchParams<{ handle: string; id: string; name: string }>()
  const { data, loading, error, reload } = useLoad(() => listProducts({ category_id: id, limit: 40 }), String(id))
  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <FlatList
        data={data?.products || []}
        keyExtractor={(p) => p.id}
        numColumns={2}
        columnWrapperStyle={{ gap: S.md }}
        contentContainerStyle={{ gap: S.xl, padding: S.lg, paddingTop: 0 }}
        ListHeaderComponent={
          <View style={{ alignItems: 'center', gap: S.xs }}>
            <T size="h" style={{ textAlign: 'center' }}>{name || 'Category'}</T>
            {!!data && <T dim>{data.count} product{data.count === 1 ? '' : 's'}</T>}
          </View>
        }
        renderItem={({ item, index }) => <ProductCard product={item} index={index} />}
        ListEmptyComponent={
          loading ? <GridSkeleton /> : error ? (
            <Notice icon="cloud-offline-outline" title="Could not load products" body={error}><Btn title="Try again" kind="soft" onPress={reload} /></Notice>
          ) : (
            <Notice icon="leaf-outline" title="Nothing here yet" body="New products are added often. Check back soon." />
          )
        }
      />
    </>
  )
}

import { useLocalSearchParams } from 'expo-router'
import { View } from 'react-native'
import { Btn, GridSkeleton, Notice, ScreenStatusBar, ShelfGrid, T, useLoad } from '@/components/ui'
import { listProducts } from '@/lib/api'
import { S } from '@/lib/theme'

/** One category on its own screen (opened from a link); the Shop tab shows the same shelves under its aisle pills. */
export default function Category() {
  const { id, name } = useLocalSearchParams<{ handle: string; id: string; name: string }>()
  const { data, loading, error, reload } = useLoad(() => listProducts({ category_id: id, limit: 60 }), String(id), 'category')
  return (
    <>
      <ScreenStatusBar style="dark" />
      <ShelfGrid
        products={data?.products || []}
        header={
          <View style={{ marginBottom: S.sm }}>
            <T size="h">{name || 'Category'}</T>
            {!!data && <T dim size="m">{data.count} product{data.count === 1 ? '' : 's'}</T>}
          </View>
        }
        empty={loading ? <GridSkeleton /> : error ? (
          <Notice icon="cloud-offline-outline" title="Could not load products" body={error}><Btn title="Try again" onPress={reload} /></Notice>
        ) : (
          <Notice icon="leaf-outline" title="Nothing here yet" body="New products are added often. Check back soon." />
        )}
      />
    </>
  )
}

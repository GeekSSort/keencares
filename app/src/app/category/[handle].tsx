import { useLocalSearchParams } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { View } from 'react-native'
import { Btn, GridSkeleton, Notice, ShelfGrid, T, useLoad } from '@/components/ui'
import { listProducts } from '@/lib/api'
import { S } from '@/lib/theme'

/** One category on its own screen (opened from a link); the Shop tab shows the same shelves under its aisle pills. */
export default function Category() {
  const { id, name } = useLocalSearchParams<{ handle: string; id: string; name: string }>()
  const { data, loading, error, reload } = useLoad(() => listProducts({ category_id: id, limit: 60 }), String(id))
  return (
    <>
      <StatusBar style="light" />
      <ShelfGrid
        products={data?.products || []}
        header={
          <View style={{ marginBottom: S.sm }}>
            <T size="h" field>{name || 'Category'}</T>
            {!!data && <T field dim size="m">{data.count} product{data.count === 1 ? '' : 's'}</T>}
          </View>
        }
        empty={loading ? <GridSkeleton /> : error ? (
          <Notice field icon="cloud-offline-outline" title="Could not load products" body={error}><Btn title="Try again" kind="white" onPress={reload} /></Notice>
        ) : (
          <Notice field icon="leaf-outline" title="Nothing here yet" body="New products are added often. Check back soon." />
        )}
      />
    </>
  )
}

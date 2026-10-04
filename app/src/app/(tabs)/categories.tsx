import { Image } from 'expo-image'
import { router } from 'expo-router'
import { Dimensions, FlatList, View } from 'react-native'
import { Block, Btn, Notice, Skeleton, T, TopBar, useLoad, useTabPad } from '@/components/ui'
import { listCategories } from '@/lib/api'
import { R, S, TINTS } from '@/lib/theme'

// a lone last tile stays one column wide instead of stretching across the row
const TILE = (Dimensions.get('window').width - S.lg * 2 - S.md) / 2

/** Two tiles a row, kept short, so most categories are on screen without scrolling. */
export default function Categories() {
  const pad = useTabPad()
  const { data: cats = [], loading, error, reload } = useLoad(listCategories)
  return (
    <View style={{ flex: 1 }}>
      <TopBar title="Categories" />
      {loading && !cats.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.md, padding: S.lg }}>
          {[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} height={136} width="47.5%" radius={R.lg} />)}
        </View>
      ) : error ? (
        <Notice icon="cloud-offline-outline" title="Could not load categories" body={error}><Btn title="Try again" kind="soft" onPress={reload} /></Notice>
      ) : (
        <FlatList
          data={cats}
          keyExtractor={(c) => c.id}
          numColumns={2}
          columnWrapperStyle={{ gap: S.md }}
          contentContainerStyle={{ paddingHorizontal: S.lg, paddingTop: S.sm, gap: S.md, paddingBottom: pad }}
          renderItem={({ item, index }) => (
            <Block outer={{ width: TILE }} color={TINTS[index % TINTS.length]} label={item.name}
              onPress={() => router.push({ pathname: '/category/[handle]', params: { handle: item.handle, id: item.id, name: item.name } })}
              style={{ height: 136, padding: S.md, alignItems: 'center', justifyContent: 'center', gap: S.xs }}>
              {/* product photos have white backgrounds; multiply blends them into the tint, as on the website */}
              {!!item.image && (
                <View style={{ mixBlendMode: 'multiply' }}>
                  <Image source={item.image} contentFit="contain" transition={150} style={{ width: 64, height: 64 }} />
                </View>
              )}
              <T bold numberOfLines={1} style={{ textAlign: 'center' }}>{item.name}</T>
            </Block>
          )}
        />
      )}
    </View>
  )
}

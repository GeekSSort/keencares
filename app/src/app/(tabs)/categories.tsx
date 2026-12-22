import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CategoryCard, SearchPill } from '@/components/browse'
import { Btn, Notice, ScreenStatusBar, Scroller, Skeleton, Title, useTabPad } from '@/components/ui'
import { listCategories } from '@/lib/api'
import { M, S } from '@/lib/theme'
import { useLoad } from '@/lib/use-load'

export default function Categories() {
  const top = useSafeAreaInsets().top
  const cats = useLoad(listCategories, '', 'cats')
  return (
    <Scroller contentContainerStyle={{ paddingTop: top + S.lg, paddingHorizontal: M, paddingBottom: useTabPad(), gap: 14 }}>
      <ScreenStatusBar style="dark" />
      <Title>Categories</Title>
      <SearchPill />
      {cats.error && !cats.data ? <Notice icon="wifi-slash" title="Could not load them" body={cats.error}><Btn title="Try again" onPress={cats.reload} style={{ alignSelf: 'stretch' }} /></Notice> : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
          {cats.data ? cats.data.map((c, i) => <CategoryCard key={c.id} c={c} i={i} />) : Array.from({ length: 8 }, (_, i) => <Skeleton key={i} width="48.5%" height={112} radius={24} />)}
        </View>
      )}
    </Scroller>
  )
}

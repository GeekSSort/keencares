import { Ionicons } from '@expo/vector-icons'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useEffect, useState } from 'react'
import { FlatList, Pressable, TextInput, View } from 'react-native'
import { GridSkeleton, Notice, ProductCard, T, TopBar, useLoad, useTabPad } from '@/components/ui'
import { listProducts } from '@/lib/api'
import { BORDER, C, F, FONT, R, S } from '@/lib/theme'

const RECENT = 'kc-recent-searches'

export default function Search() {
  const pad = useTabPad()
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [recent, setRecent] = useState<string[]>([])
  useEffect(() => { AsyncStorage.getItem(RECENT).then((v) => v && setRecent(JSON.parse(v))) }, [])
  // wait until typing pauses before searching
  useEffect(() => { const t = setTimeout(() => setQ(text.trim()), 350); return () => clearTimeout(t) }, [text])

  // with nothing typed the screen shows popular products, never a blank page
  const { data, loading, error } = useLoad(() => listProducts(q ? { q, limit: 30 } : { limit: 8 }), String(q))
  const remember = () => {
    if (q.length < 2) return
    const next = [q, ...recent.filter((r) => r.toLowerCase() !== q.toLowerCase())].slice(0, 6)
    setRecent(next)
    AsyncStorage.setItem(RECENT, JSON.stringify(next))
  }

  return (
    <View style={{ flex: 1 }}>
      <TopBar title="Search">
        <View style={{ minHeight: 56, borderRadius: R.pill, borderWidth: BORDER, borderColor: C.ink, flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingLeft: S.xl, paddingRight: S.lg }}>
          <TextInput accessibilityLabel="Search products" placeholder="Search vitamin D, sunscreen..." placeholderTextColor={C.ink60} value={text} onChangeText={setText} onSubmitEditing={remember}
            returnKeyType="search" autoCorrect={false} style={{ flex: 1, fontFamily: FONT.body, fontSize: F.b, color: C.ink, minHeight: 44 }} />
          {text ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={12} onPress={() => setText('')}>
              <Ionicons name="close-circle" size={22} color={C.ink} />
            </Pressable>
          ) : <Ionicons name="search" size={22} color={C.ink} />}
        </View>
      </TopBar>
      <FlatList
        data={data?.products || []}
        keyExtractor={(p) => p.id}
        numColumns={2}
        keyboardShouldPersistTaps="handled"
        onScrollBeginDrag={remember}
        columnWrapperStyle={{ gap: S.md }}
        contentContainerStyle={{ gap: S.xl, paddingHorizontal: S.lg, paddingTop: S.sm, paddingBottom: pad }}
        renderItem={({ item, index }) => <ProductCard product={item} index={index} />}
        ListHeaderComponent={
          q ? <T dim>{loading ? 'Searching' : `${data?.count ?? 0} result${data?.count === 1 ? '' : 's'} for "${q}"`}</T> : (
            <View style={{ gap: S.lg }}>
              {recent.length > 0 && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm }}>
                  {recent.map((r) => (
                    <Pressable key={r} accessibilityRole="button" accessibilityLabel={`Search again for ${r}`} onPress={() => setText(r)}
                      style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingHorizontal: S.lg, borderRadius: R.pill, backgroundColor: C.paper }}>
                      <Ionicons name="time-outline" size={16} color={C.ink} />
                      <T bold>{r}</T>
                    </Pressable>
                  ))}
                </View>
              )}
              <T size="h" style={{ fontSize: 28 }}>Popular right now</T>
            </View>
          )
        }
        ListEmptyComponent={
          loading ? <GridSkeleton /> : error ? <Notice icon="cloud-offline-outline" title="Search is not working" body={error} /> : (
            <Notice icon="search-outline" title="Nothing found" body={`No products match "${q}". Check the spelling or try a shorter word, such as the brand or the vitamin.`} />
          )
        }
      />
    </View>
  )
}

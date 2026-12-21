import { Ionicons } from '@expo/vector-icons'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useEffect, useState } from 'react'
import { Keyboard, Pressable, TextInput, View } from 'react-native'
import { GridSkeleton, Notice, ScreenStatusBar, ShelfGrid, T, TopBar, useLoad, useTabPad } from '@/components/ui'
import { inStock, intimateIds, listProducts } from '@/lib/api'
import { C, F, FONT, R, S } from '@/lib/theme'

const RECENT = 'kc-recent-searches'

export default function Search() {
  const pad = useTabPad()
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [recent, setRecent] = useState<string[]>([])
  useEffect(() => { AsyncStorage.getItem(RECENT).then((v) => v && setRecent(JSON.parse(v))) }, [])
  // wait until typing pauses before searching
  useEffect(() => { const t = setTimeout(() => setQ(text.trim()), 350); return () => clearTimeout(t) }, [text])

  // with nothing typed the screen shows popular products, never a blank page: only ones that can be bought, with a photo, and not
  // intimate ones (they show when searched for), the website's rule for a mixed list
  const { data, loading, error } = useLoad(() => q ? listProducts({ q, limit: 30 }) : Promise.all([listProducts({ limit: 24 }), intimateIds()]).then(([r, hide]) => {
    const products = r.products.filter((p) => p.thumbnail && inStock(p.variants?.[0]) && !hide.has(p.id)).slice(0, 9)
    return { products, count: products.length }
  }), String(q), q ? undefined : 'search')
  const remember = () => {
    if (q.length < 2) return
    const next = [q, ...recent.filter((r) => r.toLowerCase() !== q.toLowerCase())].slice(0, 6)
    setRecent(next)
    AsyncStorage.setItem(RECENT, JSON.stringify(next))
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenStatusBar style="dark" />
      <TopBar title="Search">
        <View style={{ minHeight: 54, borderRadius: R.pill, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: C.line, flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingLeft: S.xl, paddingRight: S.sm }}>
          <TextInput accessibilityLabel="Search products" placeholder="Vitamin D, sunscreen, a brand" placeholderTextColor={C.ink60} value={text} onChangeText={setText} onSubmitEditing={remember}
            returnKeyType="search" autoCorrect={false} style={{ flex: 1, fontFamily: FONT.body, fontSize: F.b, color: C.ink, minHeight: 44 }} />
          {!!text && (
            <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={12} onPress={() => setText('')}>
              <Ionicons name="close-circle" size={22} color={C.ink} />
            </Pressable>
          )}
          {/* a visible button next to the box, not only the keyboard's own key */}
          <Pressable accessibilityRole="button" accessibilityLabel="Search" onPress={() => { Keyboard.dismiss(); setQ(text.trim()); remember() }}
            style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="search" size={22} color="#FFFFFF" />
          </Pressable>
        </View>
      </TopBar>
      <ShelfGrid
        products={data?.products || []}
        bottom={pad}
        onScrollBeginDrag={remember}
        header={
          q ? <T dim size="m" style={{ marginBottom: S.sm }}>{loading ? 'Searching' : `${data?.count ?? 0} result${data?.count === 1 ? '' : 's'} for "${q}"`}</T> : (
            <View style={{ gap: S.lg, marginBottom: S.sm }}>
              {recent.length > 0 && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm }}>
                  {recent.map((r) => (
                    <Pressable key={r} accessibilityRole="button" accessibilityLabel={`Search again for ${r}`} onPress={() => setText(r)}
                      style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingHorizontal: S.lg, borderRadius: R.pill, backgroundColor: C.paper }}>
                      <Ionicons name="time-outline" size={16} color={C.ink} />
                      <T bold size="m">{r}</T>
                    </Pressable>
                  ))}
                </View>
              )}
              <T heavy size="t">Popular now</T>
            </View>
          )
        }
        empty={loading ? <GridSkeleton /> : error ? <Notice icon="cloud-offline-outline" title="Search is not working" body={error} /> : (
          <Notice icon="search-outline" title="Nothing found" body={`No products match "${q}". Check the spelling or try a shorter word, such as the brand or the vitamin.`} />
        )}
      />
    </View>
  )
}

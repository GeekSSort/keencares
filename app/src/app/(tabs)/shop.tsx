import { StatusBar } from 'expo-status-bar'
import { useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { Btn, GridSkeleton, Notice, ShelfGrid, T, TopBar, useLoad, useTabPad } from '@/components/ui'
import { listCategories, listProducts } from '@/lib/api'
import { C, M } from '@/lib/theme'

/** The shop: aisles to pick along the top, and the products of the chosen aisle standing on shelves of three. */
export default function Shop() {
  const pad = useTabPad()
  const cats = useLoad(listCategories)
  const [aisle, setAisle] = useState('') // '' = everything
  // ponytail: one page of 60 per aisle; add paging when an aisle outgrows it
  const { data, loading, error, reload } = useLoad(() => listProducts({ category_id: aisle || undefined, limit: 60 }), aisle)
  const pills = [{ id: '', name: 'All' }, ...(cats.data || [])]
  return (
    <View style={{ flex: 1, backgroundColor: C.field }}>
      <StatusBar style="light" />
      <TopBar field title="Shop">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" style={{ marginHorizontal: -M }} contentContainerStyle={{ paddingHorizontal: M, gap: 6 }}>
          {pills.map((c) => {
            const on = c.id === aisle
            return (
              <Pressable key={c.id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setAisle(c.id)}
                style={{ height: 44, paddingHorizontal: 14, borderRadius: 22, justifyContent: 'center', backgroundColor: on ? '#FFFFFF' : 'transparent' }}>
                <T bold color={on ? C.plank : C.onField}>{c.name}</T>
              </Pressable>
            )
          })}
        </ScrollView>
      </TopBar>
      <ShelfGrid
        products={data?.products || []}
        bottom={pad}
        onRefresh={reload}
        refreshing={loading && !!data}
        empty={loading ? <GridSkeleton /> : error
          ? <Notice field icon="cloud-offline-outline" title="Could not load the shop" body={error}><Btn title="Try again" kind="white" onPress={reload} /></Notice>
          : <Notice field icon="leaf-outline" title="Nothing here yet" body="New products are added often. Check back soon." />}
      />
    </View>
  )
}

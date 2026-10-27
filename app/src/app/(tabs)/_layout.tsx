import { Ionicons } from '@expo/vector-icons'
import { Tabs } from 'expo-router'
import type { ComponentProps } from 'react'
import { Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { T } from '@/components/ui'
import { useShop } from '@/lib/store'
import { C, M, TAB_BAR } from '@/lib/theme'

type Glyph = keyof typeof Ionicons.glyphMap
// the four tabs in the capsule; Search is its own round button beside it
const TABS: { name: string; label: string; on: Glyph; off: Glyph }[] = [
  { name: 'index', label: 'Shelf', on: 'file-tray-stacked', off: 'file-tray-stacked-outline' },
  { name: 'shop', label: 'Shop', on: 'storefront', off: 'storefront-outline' },
  { name: 'bag', label: 'Bag', on: 'bag-handle', off: 'bag-handle-outline' },
  { name: 'account', label: 'You', on: 'person', off: 'person-outline' },
]
// screens that sit on the green field; the others sit on the pale page
const FIELD = ['index', 'shop', 'search']

type BarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0]

/**
 * The floating navigation: a capsule of four tabs and a separate search button, over the content.
 * On the green it is a deep green glass with white glyphs (products scroll beneath it, so it must stay readable over
 * a white niche); on the page, white with ink glyphs. The selected tab is a pill.
 */
function Bar({ state, emitter, navigateToTab }: BarProps) {
  const { count } = useShop()
  const insets = useSafeAreaInsets()
  const current = state.routes[state.index].name
  const field = FIELD.includes(current)
  const glass = field ? 'rgba(0,74,35,0.90)' : 'rgba(255,255,255,0.92)'
  const fg = field ? '#FFFFFF' : C.ink
  const go = (name: string) => {
    const route = state.routes.find((r) => r.name === name)
    if (!route) return
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true })
    if (!event.defaultPrevented) navigateToTab(route.key)
  }
  const shadow = field ? {} : { shadowColor: '#12261B', shadowOpacity: 0.12, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 6 }
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: M, right: M, bottom: Math.max(insets.bottom - 13, 12), flexDirection: 'row', gap: 10, alignItems: 'center' }}>
      <View accessibilityRole="tablist" style={[{ flex: 1, height: TAB_BAR, borderRadius: TAB_BAR / 2, backgroundColor: glass, flexDirection: 'row', padding: 4 }, shadow]}>
        {TABS.map((t) => {
          const on = current === t.name
          const pill = on ? (field ? '#FFFFFF' : C.green) : 'transparent'
          const ink = on ? (field ? C.plank : '#FFFFFF') : fg
          return (
            <Pressable key={t.name} testID={`tab-${t.name}`} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.name === 'bag' && count ? `Bag, ${count} item${count === 1 ? '' : 's'}` : t.label} onPress={() => go(t.name)}
              style={{ flex: 1, borderRadius: 27, backgroundColor: pill, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={on ? t.on : t.off} size={22} color={ink} />
              <T size="s" bold color={ink} style={{ fontSize: 11, lineHeight: 14 }}>{t.label}</T>
              {t.name === 'bag' && count > 0 && (
                <View style={{ position: 'absolute', top: 4, left: '54%', minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}>
                  <T heavy color={C.onAccent} style={{ fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] }}>{count}</T>
                </View>
              )}
            </Pressable>
          )
        })}
      </View>
      <Pressable testID="tab-search" accessibilityRole="button" accessibilityLabel="Search" accessibilityState={{ selected: current === 'search' }} onPress={() => go('search')}
        style={[{ width: TAB_BAR, height: TAB_BAR, borderRadius: TAB_BAR / 2, backgroundColor: current === 'search' ? '#FFFFFF' : glass, alignItems: 'center', justifyContent: 'center' }, shadow]}>
        <Ionicons name="search" size={24} color={current === 'search' ? C.plank : fg} />
      </Pressable>
    </View>
  )
}

export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <Bar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.bg } }}>
      <Tabs.Screen name="index" options={{ title: 'Shelf', sceneStyle: { backgroundColor: C.field } }} />
      <Tabs.Screen name="shop" options={{ title: 'Shop', sceneStyle: { backgroundColor: C.field } }} />
      <Tabs.Screen name="bag" options={{ title: 'Bag' }} />
      <Tabs.Screen name="account" options={{ title: 'You' }} />
      <Tabs.Screen name="search" options={{ title: 'Search', sceneStyle: { backgroundColor: C.field } }} />
    </Tabs>
  )
}

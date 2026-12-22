import { Tabs } from 'expo-router'
import type { ComponentProps } from 'react'
import { Pressable, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { tabBag, useTabsOpen } from '@/components/flight'
import { Icon, type Glyph } from '@/components/icon'
import { CSS_OUT } from '@/components/motion'
import { Badge, T } from '@/components/ui'
import { useShop } from '@/lib/store'
import { C, TAB_BAR } from '@/lib/theme'

const TABS: { name: string; label: string; icon: Glyph }[] = [
  { name: 'index', label: 'Home', icon: 'house' },
  { name: 'categories', label: 'Categories', icon: 'squares-four' },
  { name: 'shelf', label: 'Buy again', icon: 'arrow-counter-clockwise' },
  { name: 'bag', label: 'Bag', icon: 'bag' },
  { name: 'account', label: 'You', icon: 'user' },
]
type BarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0]

/** The floating bar: five places, the open one in a lime pill, the number in the bag on its icon. */
function Bar({ state, emitter, navigateToTab }: BarProps) {
  const { count } = useShop()
  const current = state.routes[state.index].name
  const go = (name: string) => {
    const route = state.routes.find((r) => r.name === name)
    if (!route) return
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true })
    if (!event.defaultPrevented) navigateToTab(route.key)
  }
  return (
    <View accessibilityRole="tablist" style={{ position: 'absolute', left: 12, right: 12, bottom: Math.max(useSafeAreaInsets().bottom, 14), height: TAB_BAR, borderRadius: TAB_BAR / 2, backgroundColor: C.ink, flexDirection: 'row', padding: 5, boxShadow: '0px 10px 24px rgba(14,40,26,0.24)' }}>
      {/* the lime pill glides to the open place */}
      <View pointerEvents="none" style={{ position: 'absolute', left: 5, right: 5, top: 5, bottom: 5 }}>
        <Animated.View style={{ width: '20%', flex: 1, borderRadius: 28, backgroundColor: C.lime, transform: [{ translateX: `${Math.max(0, TABS.findIndex((t) => t.name === current)) * 100}%` }], transitionProperty: 'transform', transitionDuration: 240, transitionTimingFunction: CSS_OUT }} />
      </View>
      {TABS.map((t) => {
        const on = current === t.name
        const fg = on ? C.ink : '#FFFFFF'
        return (
          <Pressable key={t.name} testID={`tab-${t.name}`} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.name === 'bag' && count ? `Bag, ${count} item${count === 1 ? '' : 's'}` : t.label} onPress={() => go(t.name)}
            style={({ pressed }) => ({ flex: 1, borderRadius: 28, alignItems: 'center', justifyContent: 'center', gap: 2, opacity: pressed ? 0.7 : 1 })}>
            <View ref={t.name === 'bag' ? tabBag : undefined} collapsable={false}>
              <Icon name={t.icon} size={21} color={fg} />
              {t.name === 'bag' && count > 0 && <Badge n={count} dark={on} style={{ position: 'absolute', top: -7, left: 12 }} />}
            </View>
            {/* the bar has a fixed height: very large text settings must not push the names out of it */}
            <T semi size="xs" color={fg} numberOfLines={1} maxFontSizeMultiplier={1.05} style={{ lineHeight: 15 }}>{t.label}</T>
          </Pressable>
        )
      })}
    </View>
  )
}

export default function TabsLayout() {
  useTabsOpen()
  return (
    <Tabs tabBar={(props) => <Bar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.bg } }}>
      {TABS.map((t) => <Tabs.Screen key={t.name} name={t.name} options={{ title: t.label }} />)}
    </Tabs>
  )
}

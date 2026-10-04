import { Ionicons } from '@expo/vector-icons'
import { Tabs } from 'expo-router'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useShop } from '@/lib/store'
import { C, F, FONT, R, TAB_BAR } from '@/lib/theme'

// as on the website's phone tab bar: the active tab's icon sits on a lime pill
const icon = (on: keyof typeof Ionicons.glyphMap, off: keyof typeof Ionicons.glyphMap) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return (
      <View style={{ width: 56, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? C.lime : 'transparent' }}>
        <Ionicons name={focused ? on : off} size={22} color={focused ? C.ink : '#FFFFFF'} />
      </View>
    )
  }

export default function TabsLayout() {
  const { count } = useShop()
  const bottom = useSafeAreaInsets().bottom
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.lime,
        tabBarInactiveTintColor: 'rgba(255,255,255,0.85)',
        tabBarLabelStyle: { fontFamily: FONT.bold, fontSize: F.s, lineHeight: 20, marginTop: 2 },
        tabBarStyle: { backgroundColor: C.ink, borderTopWidth: 0, borderTopLeftRadius: R.lg, borderTopRightRadius: R.lg, paddingTop: 10, height: TAB_BAR + bottom, position: 'absolute' },
        sceneStyle: { backgroundColor: C.bg },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('home', 'home-outline') }} />
      <Tabs.Screen name="categories" options={{ title: 'Categories', tabBarIcon: icon('grid', 'grid-outline') }} />
      <Tabs.Screen name="search" options={{ title: 'Search', tabBarIcon: icon('search', 'search-outline') }} />
      <Tabs.Screen name="bag" options={{ title: 'Bag', tabBarIcon: icon('bag-handle', 'bag-handle-outline'), tabBarBadge: count || undefined, tabBarBadgeStyle: { backgroundColor: C.lime, color: C.ink, fontFamily: FONT.bold } }} />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: icon('person', 'person-outline') }} />
    </Tabs>
  )
}

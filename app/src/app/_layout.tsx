import AsyncStorage from '@react-native-async-storage/async-storage'
import { HindSiliguri_400Regular } from '@expo-google-fonts/hind-siliguri/400Regular'
import { HindSiliguri_500Medium } from '@expo-google-fonts/hind-siliguri/500Medium'
import { HindSiliguri_600SemiBold } from '@expo-google-fonts/hind-siliguri/600SemiBold'
import { HindSiliguri_700Bold } from '@expo-google-fonts/hind-siliguri/700Bold'
import { useFonts } from 'expo-font'
import * as Linking from 'expo-linking'
import { router, Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { Flight } from '@/components/flight'
import { Toast } from '@/components/toast'
import { getHome } from '@/lib/api'
import { ShopProvider } from '@/lib/store'
import { C } from '@/lib/theme'
import { WELCOMED } from '@/lib/welcome'

SplashScreen.preventAutoHideAsync()
// Home's data (banners, categories, winter tag, region) is one request: start it now, while the fonts load
getHome().catch(() => {})

/**
 * Whether to open on the welcome pages: only the first time, never for someone who already used the app (an older version left a
 * bag or a sign-in), and never when a link opened the app at a product or an order.
 */
async function isNew() {
  const [[, seen], [, cart], [, token]] = await AsyncStorage.multiGet([WELCOMED, 'kc-cart-id', 'kc-token'])
  if (seen || cart || token) return false
  const url = await Linking.getInitialURL()
  return !url || !Linking.parse(url).path
}

export default function RootLayout() {
  const [fonts, failed] = useFonts({ HindSiliguri_400Regular, HindSiliguri_500Medium, HindSiliguri_600SemiBold, HindSiliguri_700Bold, 'AnekBangla-CondensedExtraBold': require('../../assets/fonts/AnekBangla-CondensedExtraBold.ttf') })
  const [fresh, setFresh] = useState<boolean | null>(null)
  useEffect(() => { isNew().then(setFresh, () => setFresh(false)) }, [])
  const ready = (fonts || !!failed) && fresh !== null // a font that will not load must not keep the shop shut
  useEffect(() => {
    if (!ready) return
    if (fresh) router.replace('/welcome')
    SplashScreen.hideAsync()
  }, [ready, fresh])
  if (!ready) return null

  return (
    <GestureHandlerRootView style={{ flex: 1 }}><ShopProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="welcome" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="join" options={{ animation: 'fade' }} />
        <Stack.Screen name="search" options={{ animation: 'fade' }} />
        <Stack.Screen name="order/[id]" options={{ gestureEnabled: false, animation: 'fade' }} />
      </Stack>
      <Toast />
      <Flight />
    </ShopProvider></GestureHandlerRootView>
  )
}

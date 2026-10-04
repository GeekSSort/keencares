import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { ShopProvider } from '@/lib/store'
import { C, F, FONT } from '@/lib/theme'

SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  // the website's two typefaces; KCShout is Anek Bangla fixed at weight 800 and 80% width, as .kc-shout sets it
  const [ready] = useFonts({
    KCShout: require('@/assets/fonts/KCShout.ttf'),
    HindSiliguri: require('@/assets/fonts/HindSiliguri_400Regular.ttf'),
    HindSiliguriBold: require('@/assets/fonts/HindSiliguri_700Bold.ttf'),
  })
  useEffect(() => { if (ready) SplashScreen.hideAsync() }, [ready])
  if (!ready) return null

  return (
    <ShopProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShadowVisible: false,
          headerTintColor: C.ink,
          headerStyle: { backgroundColor: C.bg },
          headerTitleStyle: { fontFamily: FONT.bold, fontSize: F.t },
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: C.bg },
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="product/[handle]" options={{ title: '' }} />
        <Stack.Screen name="category/[handle]" options={{ title: '' }} />
        <Stack.Screen name="checkout" options={{ title: '', contentStyle: { backgroundColor: C.paper } }} />
        <Stack.Screen name="order/[id]" options={{ headerShown: false, gestureEnabled: false }} />
      </Stack>
    </ShopProvider>
  )
}

import { BalooDa2_500Medium, BalooDa2_600SemiBold, BalooDa2_700Bold, BalooDa2_800ExtraBold, useFonts } from '@expo-google-fonts/baloo-da-2'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { ShopProvider } from '@/lib/store'
import { C, F, FONT } from '@/lib/theme'

SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  // one rounded face for everything: it carries Latin, digits, the taka sign and Bangla
  const [ready] = useFonts({ BalooDa2_500Medium, BalooDa2_600SemiBold, BalooDa2_700Bold, BalooDa2_800ExtraBold })
  useEffect(() => { if (ready) SplashScreen.hideAsync() }, [ready])
  if (!ready) return null

  // screens on the green field carry a white header; the page screens a dark one
  const onField = { headerTintColor: '#FFFFFF', headerStyle: { backgroundColor: C.field }, contentStyle: { backgroundColor: C.field } }
  return (
    <ShopProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShadowVisible: false,
          headerTintColor: C.ink,
          headerStyle: { backgroundColor: C.bg },
          headerTitleStyle: { fontFamily: FONT.bold, fontSize: F.b },
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: C.bg },
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="product/[handle]" options={{ title: '', headerTransparent: true, headerTintColor: '#FFFFFF', headerStyle: { backgroundColor: 'transparent' } }} />
        <Stack.Screen name="category/[handle]" options={{ title: '', ...onField }} />
        <Stack.Screen name="checkout" options={{ title: 'Checkout' }} />
        <Stack.Screen name="order/[id]" options={{ headerShown: false, gestureEnabled: false, contentStyle: { backgroundColor: C.field } }} />
      </Stack>
    </ShopProvider>
  )
}

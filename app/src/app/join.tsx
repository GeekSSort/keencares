import { Image } from 'expo-image'
import { router } from 'expo-router'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Btn, H, ScreenStatusBar } from '@/components/ui'
import { C, S } from '@/lib/theme'

/** After the welcome pages: make an account, sign in, or just look around. */
export default function Join() {
  const insets = useSafeAreaInsets()
  const home = () => router.replace('/')
  return (
    <View style={{ flex: 1 }}>
      <ScreenStatusBar style="dark" />
      <Image source={require('../../assets/welcome/people-join.jpg')} contentFit="cover" contentPosition="top" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: '62%' }} />
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '76%', backgroundColor: C.bg, borderTopLeftRadius: 36, borderTopRightRadius: 36 }}>
        <ScrollView bounces={false} contentContainerStyle={{ paddingTop: 30, paddingHorizontal: 20, paddingBottom: Math.max(insets.bottom, S.md) + S.sm, gap: 10 }}>
          <Image source={require('../../assets/images/logo.png')} contentFit="contain" contentPosition="left" accessibilityLabel="KeenCares" style={{ width: 142, height: 40 }} />
          <H size={46} head style={{ marginTop: S.sm, marginBottom: S.md }}>Good things for you and your family</H>
          <Btn testID="join-signup" title="Create an account" onPress={() => { home(); router.push('/signup') }} />
          <Btn testID="join-signin" title="I have an account" kind="soft" onPress={() => { home(); router.push('/signin') }} style={{ minHeight: 54 }} />
          <Btn testID="join-look" title="Look around first" kind="text" onPress={home} />
        </ScrollView>
      </View>
    </View>
  )
}

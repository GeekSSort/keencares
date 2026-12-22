import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { AccessibilityInfo, Animated, Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon } from '@/components/icon'
import { T } from '@/components/ui'
import { C, M, S, TAB_BAR } from '@/lib/theme'

type Message = { text: string; bad?: boolean; /** offer the way to the bag */ bag?: boolean }
let show: ((m: Message) => void) | null = null
/** Says something short at the bottom of any screen for a few seconds. */
export const say = (m: Message) => { show?.(m); AccessibilityInfo.announceForAccessibility(m.text) }

/** Mounted once, over everything (the root layout). */
export function Toast() {
  const [m, setM] = useState<Message | null>(null)
  const [up] = useState(() => new Animated.Value(0))
  const bottom = Math.max(useSafeAreaInsets().bottom, 14) + TAB_BAR + S.sm
  useEffect(() => { show = setM; return () => { show = null } }, [])
  useEffect(() => {
    if (!m) return
    up.setValue(0)
    Animated.spring(up, { toValue: 1, friction: 9, tension: 90, useNativeDriver: true }).start()
    const t = setTimeout(() => setM(null), m.bad ? 5000 : 3200)
    return () => clearTimeout(t)
  }, [m, up])
  if (!m) return null
  return (
    <Animated.View pointerEvents="box-none" style={{ position: 'absolute', left: M, right: M, bottom, opacity: up, transform: [{ translateY: up.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] }}>
      <View style={{ minHeight: 56, borderRadius: 28, paddingLeft: 8, paddingRight: m.bag ? 6 : 20, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: S.md, backgroundColor: m.bad ? C.red : C.deep, boxShadow: '0px 8px 24px rgba(14,40,26,0.28)' }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: m.bad ? '#FFFFFF' : C.lime, alignItems: 'center', justifyContent: 'center' }}><Icon name={m.bad ? 'x' : 'check'} size={20} color={m.bad ? C.red : C.ink} /></View>
        <T semi color="#FFFFFF" style={{ flex: 1 }}>{m.text}</T>
        {m.bag && <Pressable accessibilityRole="button" onPress={() => { setM(null); router.navigate('/bag') }} style={{ height: 44, borderRadius: 22, paddingHorizontal: 18, backgroundColor: C.lime, justifyContent: 'center' }}><T bold>See bag</T></Pressable>}
      </View>
    </Animated.View>
  )
}

import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { AccessibilityInfo, View } from 'react-native'
import Animated, { Easing, FadeOutDown, Keyframe } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon } from '@/components/icon'
import { Press, pop } from '@/components/motion'
import { T } from '@/components/ui'
import { C, M, S, TAB_BAR } from '@/lib/theme'

type Message = { text: string; bad?: boolean; /** offer the way to the bag */ bag?: boolean; /** offer to put it back */ undo?: () => void; /** above the bag's Checkout button */ high?: boolean }
const come = new Keyframe({ 0: { opacity: 0, transform: [{ translateY: 24 }, { scale: 0.96 }] }, 100: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }], easing: Easing.bezier(0.23, 1, 0.32, 1) } }).duration(280)
let show: ((m: Message) => void) | null = null
/** Says something short at the bottom of any screen for a few seconds. */
export const say = (m: Message) => { show?.(m); AccessibilityInfo.announceForAccessibility(m.text) }

/** Mounted once, over everything (the root layout). */
export function Toast() {
  const [m, setM] = useState<Message | null>(null)
  const bottom = Math.max(useSafeAreaInsets().bottom, 14) + TAB_BAR + S.sm
  useEffect(() => { show = setM; return () => { show = null } }, [])
  useEffect(() => {
    if (!m) return
    const t = setTimeout(() => setM(null), m.bad || m.undo ? 5000 : 3200)
    return () => clearTimeout(t)
  }, [m])
  if (!m) return null
  const act = m.undo ? { title: 'Undo', go: m.undo } : m.bag ? { title: 'See bag', go: () => router.navigate('/bag') } : null
  return (
    <Animated.View key={m.text} entering={come} exiting={FadeOutDown.duration(180)} pointerEvents="box-none" style={{ position: 'absolute', left: M, right: M, bottom: bottom + (m.high ? 74 : 0) }}>
      <View style={{ minHeight: 56, borderRadius: 28, paddingLeft: 8, paddingRight: act ? 6 : 20, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: S.md, backgroundColor: m.bad ? C.red : C.deep, boxShadow: '0px 8px 24px rgba(14,40,26,0.28)' }}>
        <Animated.View entering={pop(120)} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: m.bad ? '#FFFFFF' : C.lime, alignItems: 'center', justifyContent: 'center' }}><Icon name={m.bad ? 'x' : m.undo ? 'trash' : 'check'} size={20} color={m.bad ? C.red : C.ink} /></Animated.View>
        <T semi color="#FFFFFF" style={{ flex: 1 }}>{m.text}</T>
        {act && <Press accessibilityRole="button" onPress={() => { setM(null); act.go() }} style={{ height: 44, borderRadius: 22, paddingHorizontal: 18, backgroundColor: C.lime, justifyContent: 'center' }}><T bold>{act.title}</T></Press>}
      </View>
    </Animated.View>
  )
}

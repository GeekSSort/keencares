import { Ionicons } from '@expo/vector-icons'
import { router, useLocalSearchParams } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { Animated, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Btn, Niche, Plank, Skeleton, T, useLoad } from '@/components/ui'
import { api, taka } from '@/lib/api'
import { C, M, S } from '@/lib/theme'

/** The moment the customer will remember: a clear "it worked", what happens next, and nothing else. */
export default function OrderPlaced() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const insets = useSafeAreaInsets()
  const { data } = useLoad(() => api<{ order: any }>(`/store/orders/${id}`).then((r) => r.order), String(id))
  const [pop] = useState(() => new Animated.Value(0))
  useEffect(() => { Animated.spring(pop, { toValue: 1, friction: 6, tension: 80, useNativeDriver: true }).start() }, [pop])
  const row = (label: string, value: string) => (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}><T field dim>{label}</T><T field bold style={{ fontVariant: ['tabular-nums'] }}>{value}</T></View>
  )
  return (
    <View style={{ flex: 1, backgroundColor: C.field, paddingTop: insets.top + S.xxxl, paddingBottom: insets.bottom + S.lg, paddingHorizontal: M, justifyContent: 'space-between' }}>
      <StatusBar style="light" />
      <View>
        <Animated.View style={{ alignSelf: 'flex-start', transform: [{ scale: pop }] }}>
          <Niche style={{ width: 96, height: 116, justifyContent: 'center' }}><Ionicons name="checkmark" size={52} color={C.plank} /></Niche>
        </Animated.View>
        <Plank />
        <T size="h" field style={{ marginTop: S.xxl }}>Order placed</T>
        <T field dim style={{ marginTop: S.sm }}>Thank you{data?.shipping_address?.first_name ? `, ${data.shipping_address.first_name}` : ''}. We will text you to confirm, then pack it straight away. When it arrives it goes on your shelf.</T>
        <View style={{ marginTop: S.xl, borderTopWidth: 0.5, borderTopColor: C.ruleOnField, paddingTop: S.md }}>
          {data ? (
            <>
              {row('Order number', `#${data.display_id}`)}
              {row('Pay on delivery', taka(data.total))}
              {row('Delivering to', data.shipping_address?.city || '')}
            </>
          ) : (
            <View style={{ gap: S.md }}><Skeleton field /><Skeleton field width="70%" /><Skeleton field width="50%" /></View>
          )}
        </View>
        <T size="s" field dim style={{ marginTop: S.lg }}>Keep your order number. With your mobile number it tracks the parcel in the You tab.</T>
      </View>
      <Btn title="Keep shopping" kind="white" onPress={() => router.dismissTo('/shop')} />
    </View>
  )
}

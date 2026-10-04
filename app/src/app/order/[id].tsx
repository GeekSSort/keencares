import { Ionicons } from '@expo/vector-icons'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { Animated, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Block, Btn, Skeleton, T, useLoad } from '@/components/ui'
import { api, taka } from '@/lib/api'
import { BORDER, C, S } from '@/lib/theme'

/** The moment the customer will remember: a clear "it worked", what happens next, and nothing else. */
export default function OrderPlaced() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const insets = useSafeAreaInsets()
  const { data } = useLoad(() => api<{ order: any }>(`/store/orders/${id}`).then((r) => r.order), String(id))
  const [pop] = useState(() => new Animated.Value(0))
  useEffect(() => { Animated.spring(pop, { toValue: 1, friction: 5, tension: 80, useNativeDriver: true }).start() }, [pop])

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top + S.xxxl, paddingBottom: insets.bottom + S.lg, paddingHorizontal: S.lg, justifyContent: 'space-between' }}>
      <View style={{ alignItems: 'center', gap: S.lg }}>
        <Animated.View style={{ width: 104, height: 104, borderRadius: 52, backgroundColor: C.lime, borderWidth: BORDER, borderColor: C.ink, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pop }, { rotate: '-6deg' }] }}>
          <Ionicons name="checkmark" size={60} color={C.ink} />
        </Animated.View>
        <T size="h" style={{ textAlign: 'center', fontSize: 48 }}>Order placed</T>
        <T dim style={{ textAlign: 'center' }}>Thank you{data?.shipping_address?.first_name ? `, ${data.shipping_address.first_name}` : ''}. We will text you to confirm, then pack it straight away.</T>

        <Block outer={{ alignSelf: 'stretch', marginTop: S.lg }} style={{ padding: S.lg, gap: S.md }}>
          {data ? (
            <>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T dim>Order number</T><T bold style={{ fontVariant: ['tabular-nums'] }}>#{data.display_id}</T></View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T dim>Pay on delivery</T><T bold style={{ fontVariant: ['tabular-nums'] }}>{taka(data.total)}</T></View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T dim>Delivering to</T><T bold>{data.shipping_address?.city}</T></View>
            </>
          ) : (
            <><Skeleton /><Skeleton width="70%" /><Skeleton width="50%" /></>
          )}
        </Block>
        <T size="s" dim style={{ textAlign: 'center' }}>Keep your order number. With your mobile number it tracks the parcel in the Account tab.</T>
      </View>
      <Btn title="Keep shopping" onPress={() => router.dismissTo('/')} />
    </View>
  )
}

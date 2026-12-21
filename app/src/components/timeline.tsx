import { Ionicons } from '@expo/vector-icons'
import { Linking, View } from 'react-native'
import { Btn, T } from '@/components/ui'
import { taka } from '@/lib/api'
import { C, S } from '@/lib/theme'

/** What `POST /store/kc/track` answers: the order's steps (placed, confirmed, shipped, delivered) and its courier. */
export type Tracked = {
  display_id: number; total: number; city?: string; cancelled?: boolean
  steps: { key: string; label: string; at: string | null; done: boolean }[]
  courier?: { name?: string; tracking_url?: string } | null
}

const COURIERS: Record<string, string> = { pathao: 'Pathao', steadfast: 'Steadfast', carrybee: 'CarryBee' }

/** One line that says where the order is now, in plain words. */
export function stageWords(t: Tracked) {
  if (t.cancelled) return 'This order was cancelled'
  const current = [...t.steps].reverse().find((s) => s.done)?.key
  return current === 'delivered' ? 'Delivered' : current === 'shipped' ? 'Your parcel is on the way' : current === 'confirmed' ? 'Confirmed. We are packing it.' : 'We have your order'
}

/** The order's progress as a timeline, with the courier's own tracking page when there is one. Used by Track an order and an order's screen. */
export function Timeline({ order, summary = true }: { order: Tracked; summary?: boolean }) {
  return (
    <View style={{ gap: S.lg }}>
      <View style={{ gap: S.xs }}>
        <T size="t" heavy color={order.cancelled ? C.red : C.ink}>{stageWords(order)}</T>
        {summary && <T dim style={{ fontVariant: ['tabular-nums'] }}>Order #{order.display_id} · {taka(order.total)}{order.city ? ` · ${order.city}` : ''}</T>}
      </View>
      {!order.cancelled && (
        <View>
          {order.steps.map((s, i) => (
            <View key={s.key} style={{ flexDirection: 'row', gap: S.md }}>
              <View style={{ alignItems: 'center' }}>
                <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: s.done ? C.green : '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
                  {s.done && <Ionicons name="checkmark" size={16} color="#FFFFFF" />}
                </View>
                {i < order.steps.length - 1 && <View style={{ width: 2, flex: 1, minHeight: 24, backgroundColor: order.steps[i + 1].done ? C.green : C.line }} />}
              </View>
              <View style={{ flex: 1, paddingBottom: S.lg }}>
                <T bold={s.done} dim={!s.done}>{s.label}</T>
                {!!s.at && <T size="s" dim>{new Date(s.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</T>}
              </View>
            </View>
          ))}
        </View>
      )}
      {!!order.courier?.tracking_url && (
        <Btn title={`Track with ${COURIERS[order.courier.name || ''] ?? 'the courier'}`} kind="soft" icon="open-outline" onPress={() => Linking.openURL(order.courier!.tracking_url!)} />
      )}
    </View>
  )
}

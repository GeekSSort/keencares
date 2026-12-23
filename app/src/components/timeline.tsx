import { View } from 'react-native'
import Animated, { useReducedMotion } from 'react-native-reanimated'
import { Icon, type Glyph } from '@/components/icon'
import { T } from '@/components/ui'
import { C, S } from '@/lib/theme'

/** What `POST /store/kc/track` answers: the order's steps (placed, confirmed, shipped, delivered) and its courier. */
export type Tracked = {
  display_id: number; total: number; city?: string; cancelled?: boolean
  steps: { key: string; label: string; at: string | null; done: boolean }[]
  courier?: { name?: string; tracking_url?: string } | null
}
const COURIERS: Record<string, string> = { pathao: 'Pathao', steadfast: 'Steadfast', carrybee: 'CarryBee' }
export const courierName = (name?: string) => COURIERS[name || ''] ?? 'the courier'

/** The last step that is done: 0 placed, 1 confirmed, 2 on the way, 3 delivered. */
export const stepOf = (t: Tracked) => Math.max(0, t.steps.reduce((n, s, i) => (s.done ? i : n), 0))
/** Where the order is now, in a few plain words. */
export const stageWords = (t: Tracked) => t.cancelled ? 'Cancelled' : ['We have your order', 'We are packing it', 'On its way to you', 'Delivered'][stepOf(t)] ?? 'We have your order'

const STEPS: [Glyph, string][] = [['check', 'Placed'], ['phone', 'Confirmed'], ['truck', 'On the way'], ['house-line', 'Delivered']]
/** The four steps as one line of icons: where it is now breathes, and a light runs along the way to the next. `dark` is for the deep-green cards. */
export function Progress({ at, dark }: { at: number; dark?: boolean }) {
  const on = dark ? C.lime : C.green, off = dark ? 'rgba(255,255,255,0.18)' : '#E3E9E1'
  const moving = !useReducedMotion() && at < 3
  return (
    <View accessible accessibilityLabel={`Step ${at + 1} of 4: ${STEPS[at][1]}`} style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
      {STEPS.map(([icon, label], i) => {
        const done = i <= at
        return (
          <View key={label} style={{ flex: 1, alignItems: 'center', gap: 9 }}>
            {i > 0 && <View style={{ position: 'absolute', top: 20, left: '-50%', right: '50%', marginHorizontal: 22, height: 4, overflow: 'hidden', backgroundColor: done ? on : off }}>{moving && i === at + 1 && <Animated.View style={{ width: '45%', height: 4, borderRadius: 2, backgroundColor: on, animationName: { from: { transform: [{ translateX: '-100%' }] }, to: { transform: [{ translateX: '225%' }] } }, animationDuration: 1800, animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out' }} />}</View>}
            <View style={{ width: 54, height: 54, margin: -5, alignItems: 'center', justifyContent: 'center' }}>
              {i === at && <Animated.View style={[{ position: 'absolute', width: 54, height: 54, borderRadius: 27, backgroundColor: dark ? '#3B5E37' : '#D3EBDD' }, moving && { animationName: { from: { transform: [{ scale: 0.88 }] }, to: { transform: [{ scale: 1.1 }] } }, animationDuration: 1000, animationIterationCount: 'infinite', animationDirection: 'alternate', animationTimingFunction: 'ease-in-out' }]} />}
              <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? on : dark ? '#3A5746' : off }}>
                <Icon name={icon} size={20} color={done ? (dark ? C.ink : '#FFFFFF') : dark ? C.onDeep : C.muted} />
              </View>
            </View>
            <T size="xs" bold={i === at} color={dark ? '#FFFFFF' : C.ink} numberOfLines={1} maxFontSizeMultiplier={1.05}>{label}</T>
          </View>
        )
      })}
    </View>
  )
}

/** The same steps as a list, each with the time it happened. */
export const Timeline = ({ order }: { order: Tracked }) => (
  <View>
    {order.steps.map((s, i) => {
      const last = i === order.steps.length - 1
      return (
        <View key={s.key} style={{ flexDirection: 'row', gap: 14 }}>
          <View style={{ alignItems: 'center' }}>
            <View style={{ width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: s.done ? C.green : C.card, borderWidth: s.done ? 0 : 2, borderColor: '#C6D0C8' }}>{s.done ? <Icon name="check" size={12} color="#FFFFFF" /> : null}</View>
            {!last && <View style={{ width: 2, flex: 1, minHeight: 18, backgroundColor: order.steps[i + 1].done ? C.green : '#D5DDD6' }} />}
          </View>
          <View style={{ flex: 1, paddingBottom: last ? 0 : S.lg }}>
            <T semi={s.done} color={s.done ? C.ink : C.muted}>{s.label}</T>
            {!!s.at && <T dim size="s">{new Date(s.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })}</T>}
          </View>
        </View>
      )
    })}
  </View>
)

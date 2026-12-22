import { useState } from 'react'
import { View } from 'react-native'
import { Btn, Field, T } from '@/components/ui'
import { normalizeBdPhone } from '@/lib/api'
import { S } from '@/lib/theme'

/** The two boxes that find an order without an account. */
export function TrackForm({ order: o = '', phone: p = '', busy, onFind }: { order?: string; phone?: string; busy?: boolean; onFind: (order: string, phone: string) => void }) {
  const [order, setOrder] = useState(o)
  const [phone, setPhone] = useState(p)
  const [problem, setProblem] = useState('')
  const go = () => {
    if (!order.trim()) return setProblem('Write the order number')
    if (!normalizeBdPhone(phone)) return setProblem('Write the 11-digit mobile number you ordered with')
    setProblem(''); onFind(order.replace(/^#/, '').trim(), phone.trim())
  }
  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ width: '36%' }}><Field testID="track-order" label="Order number" value={order} onChangeText={setOrder} placeholder="1042" keyboardType="number-pad" /></View>
        <View style={{ flex: 1 }}><Field testID="track-phone" label="Mobile number" value={phone} onChangeText={setPhone} placeholder="01XXXXXXXXX" keyboardType="phone-pad" autoComplete="tel" onSubmitEditing={go} /></View>
      </View>
      {!!problem && <T semi size="s" color="#B3261E">{problem}</T>}
      <Btn testID="track-submit" title="Track it" loading={busy} onPress={go} style={{ marginTop: S.xs }} />
    </View>
  )
}

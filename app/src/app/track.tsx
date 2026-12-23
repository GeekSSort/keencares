import { useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { KeyboardAvoidingView, Linking, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Progress, Timeline, courierName, stageWords, stepOf, type Tracked } from '@/components/timeline'
import { TrackForm } from '@/components/track-form'
import { Bar, Btn, Card, H, ScreenStatusBar, T, Title } from '@/components/ui'
import { api, taka } from '@/lib/api'
import { C, M, S } from '@/lib/theme'

/** Any order, with its number and the mobile number it was made with. No account needed. */
export default function Track() {
  const { order = '', phone = '' } = useLocalSearchParams<{ order?: string; phone?: string }>()
  const insets = useSafeAreaInsets()
  const [busy, setBusy] = useState(!!order && !!phone)
  const [problem, setProblem] = useState('')
  const [t, setT] = useState<Tracked | null>(null)
  const ask = (o: string, p: string) => api<{ order: Tracked }>('/store/kc/track', { body: { phone: p, order: o } }).then((r) => { setT(r.order); setProblem('') }, (e) => { setT(null); setProblem(e.message) }).finally(() => setBusy(false))
  // opened from You with both already typed
  useEffect(() => { if (order && phone) ask(order, phone) }, [order, phone])
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScreenStatusBar style="dark" /><Bar />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: M, paddingBottom: insets.bottom + S.xxl, gap: S.lg }}>
        <Title sub="With the order number and the mobile number you ordered with.">Track an order</Title>
        <Card><TrackForm order={order} phone={phone} busy={busy} onFind={(o, p) => { setBusy(true); ask(o, p) }} /></Card>
        {!!problem && <T semi color={C.red}>{problem}</T>}
        {t && (
          <>
            <View style={{ borderRadius: 28, backgroundColor: t.cancelled ? C.redSoft : C.deep, padding: 18, gap: 22 }}>
              <View style={{ gap: 5 }}><H size={32} color={t.cancelled ? C.deep : '#FFFFFF'} head>{stageWords(t)}</H><T size="s" color={t.cancelled ? C.ink : C.onDeep}>Order #{t.display_id}, {taka(t.total)}{t.city ? `, ${t.city}` : ''}</T></View>
              {!t.cancelled && <Progress at={stepOf(t)} dark />}
            </View>
            {!t.cancelled && <Card style={{ padding: 20 }}><Timeline order={t} /></Card>}
            {!!t.courier?.tracking_url && <Btn title={`See it on ${courierName(t.courier.name)}`} kind="soft" icon="truck" onPress={() => Linking.openURL(t.courier!.tracking_url!)} />}
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

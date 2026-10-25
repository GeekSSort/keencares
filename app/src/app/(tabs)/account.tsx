import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { useState } from 'react'
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, View } from 'react-native'
import { Btn, Field, Skeleton, T, TopBar, useLoad, useTabPad } from '@/components/ui'
import { api, normalizeBdPhone, taka } from '@/lib/api'
import { useShop } from '@/lib/store'
import { C, M, R, S } from '@/lib/theme'

const card = [{ backgroundColor: C.paper, borderRadius: R.lg, padding: S.lg, gap: S.lg }]

export default function Account() {
  const { signedIn } = useShop()
  const pad = useTabPad()
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <TopBar title="You" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: M, paddingTop: S.sm, gap: S.lg, paddingBottom: pad }}>
        {signedIn ? <Profile /> : <SignIn />}
        <Track />
        <Help />
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

// What the website keeps in its footer lives here, as a short list. The pages themselves open from the website.
const SITE = (process.env.EXPO_PUBLIC_SITE_URL || 'https://keencares.com').replace(/\/$/, '') + '/bd'
const HELP: [keyof typeof Ionicons.glyphMap, string, string][] = [
  ['bicycle-outline', 'Delivery information', '/delivery'],
  ['refresh-outline', 'Returns and refunds', '/returns'],
  ['help-circle-outline', 'Questions and answers', '/faq'],
  ['chatbubbles-outline', 'Contact us', '/contact'],
  ['document-text-outline', 'Terms and privacy', '/terms'],
]
function Help() {
  return (
    <View style={[...card, { gap: 0, paddingVertical: S.sm }]}>
      {HELP.map(([icon, label, path], i) => (
        <Pressable key={path} accessibilityRole="link" onPress={() => Linking.openURL(SITE + path)}
          style={({ pressed }) => ({ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: S.md, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, opacity: pressed ? 0.6 : 1 })}>
          <Ionicons name={icon} size={20} color={C.ink} />
          <T bold style={{ flex: 1 }}>{label}</T>
          <Ionicons name="arrow-forward" size={18} color={C.ink} />
        </Pressable>
      ))}
    </View>
  )
}

/** Sign in with a code sent by SMS, or with the account's password, as on the website. The phone number is the account. */
function SignIn() {
  const { signIn } = useShop()
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [usePassword, setUsePassword] = useState(false)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setProblem('')
    try { await fn() } catch (e: any) { setProblem(e.message); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error) } finally { setBusy(false) }
  }
  const request = () => run(async () => {
    if (!normalizeBdPhone(phone)) throw new Error('Enter a valid 11-digit mobile number (01XXXXXXXXX)')
    await api('/store/otp/request', { body: { phone } })
    setSent(true)
  })
  const verify = () => run(async () => {
    const { token } = await api('/store/otp/verify', { body: { phone, code } })
    await signIn(token)
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
  })
  const withPassword = () => run(async () => {
    if (!normalizeBdPhone(phone)) throw new Error('Enter a valid 11-digit mobile number (01XXXXXXXXX)')
    const { token } = await api('/store/phone-auth/login', { body: { phone, password } })
    await signIn(token)
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
  })
  if (usePassword) return (
    <View style={card}>
      <View style={{ gap: S.xs }}>
        <T size="t" heavy>Sign in</T>
        <T dim>Use your mobile number and the password you set on keencares.com.</T>
      </View>
      <Field testID="login-phone" label="Mobile number" value={phone} onChangeText={setPhone} placeholder="01XXXXXXXXX" keyboardType="phone-pad" autoComplete="tel" />
      <Field testID="login-password" label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" textContentType="password" autoCapitalize="none" onSubmitEditing={withPassword} />
      {!!problem && <T size="s" bold color={C.red}>{problem}</T>}
      <Btn testID="login-submit" title="Sign in" loading={busy} disabled={!phone || !password} onPress={withPassword} />
      <Btn title="Use an SMS code instead" kind="ghost" onPress={() => { setUsePassword(false); setProblem('') }} />
    </View>
  )
  return (
    <View style={card}>
      <View style={{ gap: S.xs }}>
        <T size="t" heavy>Sign in</T>
        <T dim>{sent ? `Enter the 6-digit code we sent to ${normalizeBdPhone(phone)}.` : 'Use your mobile number. We send a code by SMS; no password needed.'}</T>
      </View>
      {sent
        ? <Field label="SMS code" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} autoComplete="sms-otp" textContentType="oneTimeCode" autoFocus />
        : <Field label="Mobile number" value={phone} onChangeText={setPhone} placeholder="01XXXXXXXXX" keyboardType="phone-pad" autoComplete="tel" />}
      {!!problem && <T size="s" bold color={C.red}>{problem}</T>}
      <Btn title={sent ? 'Sign in' : 'Send code'} loading={busy} disabled={sent && code.length < 6} onPress={sent ? verify : request} />
      {sent
        ? <Btn title="Use a different number" kind="ghost" onPress={() => { setSent(false); setCode(''); setProblem('') }} />
        : <Btn title="Sign in with a password" kind="ghost" onPress={() => { setUsePassword(true); setProblem('') }} />}
    </View>
  )
}

function Profile() {
  const { signOut } = useShop()
  const me = useLoad(() => api<{ customer: any }>('/store/customers/me').then((r) => r.customer))
  const orders = useLoad(() => api<{ orders: any[] }>('/store/orders?limit=10&order=-created_at').then((r) => r.orders))
  const name = [me.data?.first_name, me.data?.last_name].filter(Boolean).join(' ')
  return (
    <>
      <View style={[...card, { flexDirection: 'row', alignItems: 'center' }]}>
        <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' }}>
          <T size="t" heavy color="#FFFFFF">{(name || 'K').charAt(0).toUpperCase()}</T>
        </View>
        <View style={{ flex: 1 }}>
          {me.loading ? <Skeleton width="60%" /> : <T size="t" heavy>{name || 'Signed in'}</T>}
          <T dim style={{ fontVariant: ['tabular-nums'] }}>{me.data?.phone || ''}</T>
        </View>
      </View>
      <View style={card}>
        <T size="t" heavy>Your orders</T>
        {orders.loading ? <><Skeleton /><Skeleton width="70%" /></> : orders.error ? <T dim>{orders.error}</T> : !orders.data?.length ? (
          <T dim>No orders yet. Your first one will show up here.</T>
        ) : orders.data.map((o) => (
          <View key={o.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View>
              <T bold style={{ fontVariant: ['tabular-nums'] }}>#{o.display_id}</T>
              <T size="s" dim>{new Date(o.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</T>
            </View>
            <T bold style={{ fontVariant: ['tabular-nums'] }}>{taka(o.total)}</T>
          </View>
        ))}
      </View>
      <Btn title="Sign out" kind="ghost" onPress={signOut} />
    </>
  )
}

/** Track a parcel with the order number and phone, shown as a timeline rather than a list of dates. */
function Track() {
  const [phone, setPhone] = useState('')
  const [order, setOrder] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [found, setFound] = useState<any | null>(null)
  const find = async () => {
    setBusy(true)
    setProblem('')
    try { setFound((await api('/store/kc/track', { body: { phone, order } })).order) } catch (e: any) { setFound(null); setProblem(e.message) } finally { setBusy(false) }
  }
  const current = found ? [...found.steps].reverse().find((s: any) => s.done) : null
  return (
    <View style={card}>
      <View style={{ gap: S.xs }}>
        <T size="t" heavy>Track an order</T>
        <T dim>Enter the order number from your SMS and the mobile number you ordered with.</T>
      </View>
      <Field label="Order number" value={order} onChangeText={setOrder} placeholder="e.g. 199" keyboardType="number-pad" />
      <Field label="Mobile number" value={phone} onChangeText={setPhone} placeholder="01XXXXXXXXX" keyboardType="phone-pad" />
      {!!problem && <T size="s" bold color={C.red}>{problem}</T>}
      <Btn title="Track order" kind="soft" loading={busy} disabled={!order || !phone} onPress={find} />

      {found && (
        <View style={{ gap: S.lg, borderTopWidth: 0.5, borderTopColor: C.line, paddingTop: S.lg }}>
          <View style={{ gap: S.xs }}>
            <T size="t" heavy color={found.cancelled ? C.red : C.ink}>{found.cancelled ? 'This order was cancelled' : current?.key === 'delivered' ? 'Delivered' : current?.key === 'shipped' ? 'Your parcel is on the way' : current?.key === 'confirmed' ? 'Confirmed. We are packing it.' : 'We have your order'}</T>
            <T dim style={{ fontVariant: ['tabular-nums'] }}>Order #{found.display_id} · {taka(found.total)} · {found.city}</T>
          </View>
          {!found.cancelled && (
            <View>
              {found.steps.map((s: any, i: number) => (
                <View key={s.key} style={{ flexDirection: 'row', gap: S.md }}>
                  <View style={{ alignItems: 'center' }}>
                    <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: s.done ? C.green : '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
                      {s.done && <Ionicons name="checkmark" size={16} color="#FFFFFF" />}
                    </View>
                    {i < found.steps.length - 1 && <View style={{ width: 2, flex: 1, minHeight: 24, backgroundColor: found.steps[i + 1].done ? C.green : C.line }} />}
                  </View>
                  <View style={{ flex: 1, paddingBottom: S.lg }}>
                    <T bold={s.done} dim={!s.done}>{s.label}</T>
                    {!!s.at && <T size="s" dim>{new Date(s.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</T>}
                  </View>
                </View>
              ))}
            </View>
          )}
          {!!found.courier?.tracking_url && <Btn title={`Track with ${found.courier.name === 'pathao' ? 'Pathao' : 'Steadfast'}`} kind="soft" icon="open-outline" onPress={() => Linking.openURL(found.courier.tracking_url)} />}
        </View>
      )}
    </View>
  )
}

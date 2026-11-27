import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Btn, Field, ScreenStatusBar, Skeleton, T, TopBar, useLoad, useTabPad } from '@/components/ui'
import { SITE, api, normalizeBdPhone, taka } from '@/lib/api'
import { useShop } from '@/lib/store'
import { C, M, R, S } from '@/lib/theme'

const card = [{ backgroundColor: C.paper, borderRadius: R.lg, padding: S.lg, gap: S.lg }]

export default function Account() {
  const { signedIn, signOut } = useShop()
  const pad = useTabPad()
  const [tracking, setTracking] = useState(false)
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenStatusBar style="dark" />
      <TopBar title="You" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: M, paddingTop: S.sm, gap: S.xl, paddingBottom: pad }}>
        {signedIn ? <Profile /> : <SignIn />}
        <View style={{ gap: S.md }}>
          <SectionLabel>Help</SectionLabel>
          <Group>
            <ListRow icon="locate-outline" label="Track an order" onPress={() => setTracking(true)} />
            {HELP.map(([icon, label, path]) => <ListRow key={path} icon={icon} label={label} onPress={() => Linking.openURL(SITE + path)} />)}
          </Group>
        </View>
        {signedIn && (
          <Group>
            <ListRow icon="log-out-outline" label="Sign out" danger onPress={signOut} />
          </Group>
        )}
      </ScrollView>
      <TrackSheet visible={tracking} onClose={() => setTracking(false)} />
    </KeyboardAvoidingView>
  )
}

// What the website keeps in its footer lives here, as a short list. The pages themselves open from the website.
const HELP: [keyof typeof Ionicons.glyphMap, string, string][] = [
  ['bicycle-outline', 'Delivery information', '/delivery'],
  ['refresh-outline', 'Returns and refunds', '/returns'],
  ['help-circle-outline', 'Questions and answers', '/faq'],
  ['chatbubbles-outline', 'Contact us', '/contact'],
  ['document-text-outline', 'Terms and privacy', '/terms'],
]

/** Small grey caption above a list, as phone settings screens do it. */
const SectionLabel = ({ children }: { children: string }) => (
  <T size="s" bold dim style={{ letterSpacing: 0.8, marginLeft: S.sm, marginBottom: -S.sm }}>{children.toUpperCase()}</T>
)

/** One rounded panel holding rows; the rows draw their own hairlines. */
const Group = ({ children }: { children: ReactNode }) => (
  <View style={{ backgroundColor: C.paper, borderRadius: R.lg, overflow: 'hidden' }}>{children}</View>
)

/** A tappable row: icon in a chip, label, chevron. 56px tall, so a thumb finds it. */
function ListRow({ icon, label, sub, value, onPress, danger, first }: { icon: keyof typeof Ionicons.glyphMap; label: string; sub?: string; value?: string; onPress: () => void; danger?: boolean; first?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => { Haptics.selectionAsync(); onPress() }}
      style={({ pressed }) => ({ minHeight: 60, paddingHorizontal: S.lg, flexDirection: 'row', alignItems: 'center', gap: S.md, backgroundColor: pressed ? 'rgba(18,38,27,0.06)' : 'transparent', borderTopWidth: first ? 0 : 0.5, borderTopColor: C.line })}>
      <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: danger ? 'rgba(180,35,24,0.12)' : '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={19} color={danger ? C.red : C.greenText} />
      </View>
      <View style={{ flex: 1 }}>
        <T bold color={danger ? C.red : C.ink}>{label}</T>
        {!!sub && <T size="s" dim>{sub}</T>}
      </View>
      {!!value && <T bold style={{ fontVariant: ['tabular-nums'] }}>{value}</T>}
      {!danger && <Ionicons name="chevron-forward" size={18} color={C.ink60} />}
    </Pressable>
  )
}

/** Track an order opens as a sheet, so the You screen stays a list. */
function TrackSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets()
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: Platform.OS === 'android' ? insets.top : 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: S.lg }}>
          <T size="t" heavy>Track an order</T>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={12} onPress={onClose}><Ionicons name="close" size={24} color={C.ink} /></Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: M, paddingBottom: insets.bottom + S.xxl }}>
          <Track />
        </ScrollView>
      </View>
    </Modal>
  )
}

// Mobile-number sign-in (SMS code, phone + password) is kept but switched off, as on the website: EXPO_PUBLIC_PHONE_LOGIN=1 turns it on.
const PHONE_LOGIN = process.env.EXPO_PUBLIC_PHONE_LOGIN === '1'

function SignIn() {
  const [byPhone, setByPhone] = useState(false)
  if (!PHONE_LOGIN) return <EmailSignIn />
  return (
    <>
      {byPhone ? <PhoneSignIn /> : <EmailSignIn />}
      <Btn title={byPhone ? 'Use email and password' : 'Use a mobile number instead'} kind="ghost" onPress={() => setByPhone(!byPhone)} />
    </>
  )
}

/** Sign in or create an account with an email and a password, as on the website (Medusa's emailpass). */
function EmailSignIn() {
  const { signIn } = useShop()
  const [register, setRegister] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const mail = email.trim().toLowerCase()
  const login = () => api<{ token: string }>('/auth/customer/emailpass', { body: { email: mail, password } }).then((r) => r.token)
  const submit = async () => {
    setBusy(true)
    setProblem('')
    try {
      if (register) {
        if (password.length < 6) throw new Error('The password needs at least 6 characters')
        const mobile = phone.trim() ? normalizeBdPhone(phone) : ''
        if (phone.trim() && !mobile) throw new Error('Enter a valid 11-digit mobile number (01XXXXXXXXX), or leave it empty')
        const { token: first } = await api<{ token: string }>('/auth/customer/emailpass/register', { body: { email: mail, password } })
        const [first_name, ...rest] = name.trim().split(/\s+/)
        await api('/store/customers', {
          body: { email: mail, first_name: first_name || '', last_name: rest.join(' '), ...(mobile ? { phone: mobile } : {}) },
          headers: { authorization: `Bearer ${first}` },
        })
      }
      await signIn(await login())
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    } catch (e: any) {
      setProblem(e.message)
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
    } finally { setBusy(false) }
  }
  return (
    <View style={card}>
      <View style={{ gap: S.xs }}>
        <T size="t" heavy>{register ? 'Create an account' : 'Sign in'}</T>
        <T dim>{register ? 'Your orders and your shelf stay with this email.' : 'Use the email and password you set on keencares.com.'}</T>
      </View>
      {register && <Field testID="register-name" label="Name" value={name} onChangeText={setName} autoComplete="name" textContentType="name" />}
      <Field testID="login-email" label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" />
      {register && <Field testID="register-phone" label="Mobile number (optional)" value={phone} onChangeText={setPhone} placeholder="01XXXXXXXXX" keyboardType="phone-pad" autoComplete="tel" />}
      <Field testID="login-password" label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete={register ? 'new-password' : 'current-password'} textContentType={register ? 'newPassword' : 'password'} onSubmitEditing={submit} />
      {!!problem && <T size="s" bold color={C.red}>{problem}</T>}
      <Btn testID="login-submit" title={register ? 'Create account' : 'Sign in'} loading={busy} disabled={!mail || !password || (register && !name.trim())} onPress={submit} />
      {!register && <T size="s" dim>Forgot your password? Call or WhatsApp the shop (Contact us, below) and we will reset it.</T>}
      <Btn title={register ? 'I already have an account' : 'Create an account'} kind="ghost" onPress={() => { setRegister(!register); setProblem('') }} />
    </View>
  )
}

/** Sign in with a code sent by SMS, or with the account's password, as on the website. The phone number is the account. */
function PhoneSignIn() {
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
  const me = useLoad(() => api<{ customer: any }>('/store/customers/me').then((r) => r.customer))
  const orders = useLoad(() => api<{ orders: any[] }>('/store/orders?limit=10&order=-created_at').then((r) => r.orders))
  const name = [me.data?.first_name, me.data?.last_name].filter(Boolean).join(' ')
  const mail = me.data?.email && !/@phone\.invalid$/.test(me.data.email) ? me.data.email : ''
  return (
    <>
      <View style={{ alignItems: 'center', gap: S.sm, paddingVertical: S.md }}>
        <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' }}>
          <T size="h" heavy color="#FFFFFF" style={{ lineHeight: 44 }}>{(name || 'K').charAt(0).toUpperCase()}</T>
        </View>
        {me.loading ? <Skeleton width={160} /> : <T size="t" heavy>{name || 'Signed in'}</T>}
        <T dim style={{ fontVariant: ['tabular-nums'] }}>{[mail, me.data?.phone].filter(Boolean).join(' · ')}</T>
      </View>
      <View style={{ gap: S.md }}>
        <SectionLabel>Your orders</SectionLabel>
        {orders.loading ? (
          <View style={[card, { gap: S.md }]}><Skeleton /><Skeleton width="70%" /></View>
        ) : orders.error ? <T dim>{orders.error}</T> : !orders.data?.length ? (
          <View style={[card, { alignItems: 'center', gap: S.sm }]}>
            <Ionicons name="receipt-outline" size={28} color={C.ink60} />
            <T dim style={{ textAlign: 'center' }}>No orders yet. Your first one will show up here.</T>
          </View>
        ) : (
          <Group>
            {orders.data.map((o, i) => (
              <ListRow key={o.id} first={!i} icon="receipt-outline" label={`Order #${o.display_id}`} value={taka(o.total)}
                sub={new Date(o.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                onPress={() => router.push({ pathname: '/order/[id]', params: { id: o.id } })} />
            ))}
          </Group>
        )}
      </View>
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
          {!!found.courier?.tracking_url && <Btn title={`Track with ${{ pathao: 'Pathao', steadfast: 'Steadfast', carrybee: 'CarryBee' }[found.courier.name as string] ?? 'courier'}`} kind="soft" icon="open-outline" onPress={() => Linking.openURL(found.courier.tracking_url)} />}
        </View>
      )}
    </View>
  )
}

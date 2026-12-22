import * as Haptics from 'expo-haptics'
import { useState } from 'react'
import { View } from 'react-native'
import { Btn, Field, T } from '@/components/ui'
import { api, normalizeBdPhone } from '@/lib/api'
import { useShop } from '@/lib/store'
import { C } from '@/lib/theme'

/** Sign in with a code sent by SMS, or with the account's password. Switched off until SMS is set up (see `account-form.tsx`). */
export function PhoneSignIn({ onDone }: { onDone: () => void }) {
  const { signIn } = useShop()
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [byPassword, setByPassword] = useState(false)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const run = async (fn: () => Promise<void>) => {
    if (!normalizeBdPhone(phone)) return setProblem('Write an 11-digit mobile number (01XXXXXXXXX)')
    setBusy(true); setProblem('')
    try { await fn() } catch (e: any) { setProblem(e.message); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error) } finally { setBusy(false) }
  }
  const enter = async (path: string, body: object) => { await signIn((await api<{ token: string }>(path, { body })).token); onDone() }
  const request = () => run(async () => { await api('/store/otp/request', { body: { phone } }); setSent(true) })
  const verify = () => run(() => enter('/store/otp/verify', { phone, code }))
  const login = () => run(() => enter('/store/phone-auth/login', { phone, password }))
  const number = <Field testID="login-phone" label="Mobile number" icon="phone" value={phone} onChangeText={setPhone} placeholder="01XXXXXXXXX" keyboardType="phone-pad" autoComplete="tel" />
  return (
    <View style={{ gap: 14 }}>
      {byPassword ? <>{number}<Field label="Password" icon="lock-simple" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" textContentType="password" onSubmitEditing={login} /></>
        : sent ? <Field label="SMS code" note={`We sent it to ${normalizeBdPhone(phone)}`} value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} autoComplete="sms-otp" textContentType="oneTimeCode" autoFocus /> : number}
      {!!problem && <T semi size="s" color={C.red}>{problem}</T>}
      {byPassword ? <Btn title="Sign in" loading={busy} disabled={!phone || !password} onPress={login} /> : <Btn title={sent ? 'Sign in' : 'Send code'} loading={busy} disabled={sent && code.length < 6} onPress={sent ? verify : request} />}
      <Btn kind="text" title={sent ? 'Use a different number' : byPassword ? 'Use an SMS code instead' : 'Use a password instead'} onPress={() => { setProblem(''); if (sent) { setSent(false); setCode('') } else setByPassword(!byPassword) }} />
    </View>
  )
}

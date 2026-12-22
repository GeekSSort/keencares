import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Image } from 'expo-image'
import { Keyboard, KeyboardAvoidingView, Pressable, View, type ScrollViewInstance, type TextInputInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Disc } from '@/components/art'
import { Icon } from '@/components/icon'
import { PhoneSignIn } from '@/components/phone-sign-in'
import { Bar, Btn, Field, Foot, Round, ScreenStatusBar, Scroller, T, Title } from '@/components/ui'
import { api, normalizeBdPhone } from '@/lib/api'
import { useShop } from '@/lib/store'
import { C, S, TINT } from '@/lib/theme'

// Mobile-number sign-in (SMS code, phone + password) is kept but switched off, as on the website: EXPO_PUBLIC_PHONE_LOGIN=1 turns it on.
const PHONE_LOGIN = process.env.EXPO_PUBLIC_PHONE_LOGIN === '1'
/** Signed in: close every page of the way in and stand on Home. */
export const signedInHome = () => { if (router.canDismiss()) router.dismissAll(); router.navigate('/') }

/** Sign in or create an account with an e-mail and a password, as on the website (Medusa's emailpass). */
export function AccountForm({ register }: { register?: boolean }) {
  const { signIn } = useShop()
  const insets = useSafeAreaInsets()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [shown, setShown] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [byPhone, setByPhone] = useState(false)
  const mail = email.trim().toLowerCase()
  const long = password.length >= 6
  const ready = !!mail && !!password && (!register || (!!name.trim() && long))

  const submit = async () => {
    if (!ready || busy) return
    setBusy(true); setProblem('')
    try {
      if (register) {
        const mobile = phone.trim() ? normalizeBdPhone(phone) : ''
        if (phone.trim() && !mobile) throw new Error('Write an 11-digit mobile number (01XXXXXXXXX), or leave it empty')
        const { token } = await api<{ token: string }>('/auth/customer/emailpass/register', { body: { email: mail, password } })
        const [first_name, ...rest] = name.trim().split(/\s+/)
        await api('/store/customers', { body: { email: mail, first_name: first_name || '', last_name: rest.join(' '), ...(mobile ? { phone: mobile } : {}) }, headers: { authorization: `Bearer ${token}` } })
      }
      await signIn((await api<{ token: string }>('/auth/customer/emailpass', { body: { email: mail, password } })).token)
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      signedInHome()
    } catch (e: any) {
      setProblem(e.message)
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
    } finally { setBusy(false) }
  }
  // signing in: both boxes and the button stay in sight above the keyboard, the pictures go up
  const page = useRef<ScrollViewInstance>(null)
  const passwordBox = useRef<TextInputInstance>(null)
  useEffect(() => {
    if (register) return
    const s = Keyboard.addListener('keyboardDidShow', () => { setTimeout(() => page.current?.scrollToEnd({ animated: true }), 60) })
    return () => s.remove()
  }, [register])
  // the other page takes this one's place, so Back leads out and not round in circles
  const swap = () => router.replace(register ? '/signin' : '/signup')

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScreenStatusBar style="dark" />
      <Scroller ref={page} shade={register ? C.bg : TINT.mint.bg} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: S.xl }}>
        {!register && <Disc size={510} color={TINT.mint.bg} style={{ left: -60, top: -230 + insets.top }} />}
        <Bar />
        {!register && (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, height: 160 }}>
            {([[require('../../assets/welcome/glyc.jpg'), 92, 116, '-8deg'], [require('../../assets/welcome/aveeno.jpg'), 100, 136, '0deg'], [require('../../assets/welcome/mag.jpg'), 92, 116, '8deg']] as const).map(([src, width, height, rotate], i) => (
              <View key={i} style={{ width, height, borderRadius: 26, backgroundColor: '#FFFFFF', padding: 10, transform: [{ rotate }] }}><Image source={src} contentFit="contain" style={{ flex: 1 }} /></View>
            ))}
          </View>
        )}
        <View style={{ paddingHorizontal: 20, paddingTop: S.md, gap: 20 }}>
          <Title sub={register ? 'See your orders and buy again in one tap.' : 'Your orders and your shelf are waiting.'}>{register ? 'Create your account' : 'Welcome back'}</Title>
          {byPhone ? <PhoneSignIn onDone={signedInHome} /> : (
            <View style={{ gap: 14 }}>
              {register && <Field testID="register-name" label="Your name" icon="user" value={name} onChangeText={setName} autoComplete="name" textContentType="name" />}
              <Field testID="login-email" label="E-mail" icon="envelope-simple" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => passwordBox.current?.focus()} />
              {register && <Field testID="register-phone" label="Mobile number (optional)" icon="phone" value={phone} onChangeText={setPhone} placeholder="01XXXXXXXXX" keyboardType="phone-pad" autoComplete="tel" />}
              <Field ref={passwordBox} testID="login-password" label="Password" icon="lock-simple" value={password} onChangeText={setPassword} secureTextEntry={!shown} autoCapitalize="none" autoCorrect={false} autoComplete={register ? 'new-password' : 'current-password'} textContentType={register ? 'newPassword' : 'password'} returnKeyType="go" onSubmitEditing={submit}
                right={<Round icon={shown ? 'eye-slash' : 'eye'} label={shown ? 'Hide password' : 'Show password'} bg="transparent" color={C.muted} onPress={() => setShown((v) => !v)} />} />
              {register && <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}><View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: long ? C.green : '#C6D0C8', alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={12} color="#FFFFFF" /></View><T semi size="s" color={long ? C.link : C.muted}>At least 6 characters</T></View>}
              {!register && <Pressable accessibilityRole="link" onPress={() => router.push('/forgot')} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}><T bold color={C.link}>Forgot your password?</T></Pressable>}
            </View>
          )}
          {!!problem && <T semi color={C.red} accessibilityLiveRegion="polite">{problem}</T>}
          {PHONE_LOGIN && !register && <Btn title={byPhone ? 'Use e-mail and password' : 'Use a mobile number instead'} kind="text" onPress={() => setByPhone(!byPhone)} />}
        </View>
      </Scroller>
      <Foot>
        {!byPhone && <Btn testID="login-submit" title={register ? 'Create account' : 'Sign in'} loading={busy} disabled={!ready} onPress={submit} />}
        <Pressable testID="login-swap" accessibilityRole="link" onPress={swap} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: S.xs }}><T>{register ? 'Have an account?' : 'New here?'}</T><T bold color={C.link}>{register ? 'Sign in' : 'Create an account'}</T></Pressable>
      </Foot>
    </KeyboardAvoidingView>
  )
}

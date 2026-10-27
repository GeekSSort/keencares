import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, SectionList, Switch, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Block, Btn, Field, Notice, T, useLoad } from '@/components/ui'
import { api, normalizeBdPhone, rememberOrder, shelfSubtotal, taka, taxLine } from '@/lib/api'
import { DIVISIONS, INSIDE_DHAKA, divisionOf } from '@/lib/districts'
import { useShop } from '@/lib/store'
import { C, M, R, S } from '@/lib/theme'

const COD = 'pp_system_default'
const GROUPS = [{ title: 'Inside Dhaka', data: [INSIDE_DHAKA] }, ...DIVISIONS.map((d) => ({ title: `${d.division} division`, data: d.districts }))]

/** One-page cash-on-delivery checkout, the same steps the website takes: details, delivery, payment, place order. */
export default function Checkout() {
  const insets = useSafeAreaInsets()
  const { cart, setCart, reset } = useShop()
  const [f, setF] = useState({ name: '', phone: '', district: '', area: '', address: '', note: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  // the same consent the website asks for: offers and reminders by SMS (order updates are always sent)
  const [smsOk, setSmsOk] = useState(false)
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const set = (k: keyof typeof f) => (v: string) => { setF((s) => ({ ...s, [k]: v })); setErrors((e) => ({ ...e, [k]: '' })) }

  const options = useLoad(() => api<{ shipping_options: any[] }>(`/store/shipping-options?cart_id=${cart?.id}`).then((r) => r.shipping_options), String(cart?.id))
  // "Dhaka City" takes the Inside Dhaka option, every other district the Outside Dhaka one
  const option = useMemo(() => {
    const byName = (word: string) => options.data?.find((o) => o.name.toLowerCase().includes(word))
    return (f.district === INSIDE_DHAKA ? byName('inside') : byName('outside')) || options.data?.[0]
  }, [options.data, f.district])

  // choosing a district sets the delivery method, so the total below is the real one
  useEffect(() => {
    if (!cart?.id || !option || !f.district) return
    if (cart.shipping_methods?.[0]?.shipping_option_id === option.id) return
    api(`/store/carts/${cart.id}/shipping-methods`, { body: { option_id: option.id } }).then((r) => setCart(r.cart), () => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [option?.id, f.district])

  if (!cart?.items?.length) return <Notice icon="bag-handle-outline" title="Your bag is empty"><Btn title="Go to the shop" onPress={() => router.navigate('/shop')} /></Notice>

  const place = async () => {
    const phone = normalizeBdPhone(f.phone)
    const e: Record<string, string> = {}
    if (f.name.trim().length < 2) e.name = 'Please enter your name'
    if (!phone) e.phone = 'Enter a valid 11-digit mobile number (01XXXXXXXXX)'
    if (!f.district) e.district = 'Please choose your district'
    if (f.address.trim().length < 5) e.address = 'Please write your full address (house, road, area)'
    setErrors(e)
    if (Object.keys(e).length || !phone) return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
    if (!option) return setProblem('Delivery is not available right now. Please try again.')

    setBusy(true)
    setProblem('')
    try {
      const [first, ...rest] = f.name.trim().split(/\s+/)
      const address = { first_name: first, last_name: rest.join(' '), phone, address_1: f.address.trim().slice(0, 250), address_2: f.area.trim().slice(0, 120), city: f.district, province: divisionOf(f.district), postal_code: '', country_code: 'bd' }
      // guests have no e-mail: the placeholder keeps orders grouped by phone and is never mailed
      await api(`/store/carts/${cart.id}`, { body: { email: `${phone}@phone.invalid`, shipping_address: address, billing_address: address, metadata: { kc_note: f.note.slice(0, 300), kc_sms_ok: smsOk, kc_phone: phone, kc_source: "app" } } })
      await api(`/store/carts/${cart.id}/shipping-methods`, { body: { option_id: option.id } })
      const { payment_collection } = await api('/store/payment-collections', { body: { cart_id: cart.id } })
      await api(`/store/payment-collections/${payment_collection.id}/payment-sessions`, { body: { provider_id: COD } })
      const res = await api(`/store/carts/${cart.id}/complete`, { method: 'POST' })
      if (res.type !== 'order') throw new Error(res.error?.message || "We couldn't place the order. Please check the details and try again.")
      await rememberOrder(res.order.id, cart.id)
      await reset()
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      router.replace({ pathname: '/order/[id]', params: { id: res.order.id } })
    } catch (err: any) {
      setProblem(err.message)
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
    } finally {
      setBusy(false)
    }
  }

  const card = { backgroundColor: C.paper, borderRadius: R.lg, padding: S.lg, gap: S.lg } as const
  // numbered circle and section name, the same three steps as the website's checkout
  const step = (n: number, title: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.md }}>
      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' }}><T heavy size="m" color="#FFFFFF">{n}</T></View>
      <T size="t" heavy>{title}</T>
    </View>
  )
  const row = (label: string, value: string, strong = false) => (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: S.md }}>
      <T bold={strong} dim={!strong} style={{ flex: 1 }}>{label}</T>
      <T bold size={strong ? 'h' : 'b'} style={{ fontVariant: ['tabular-nums'] }}>{value}</T>
    </View>
  )
  const tax = taxLine(cart)
  const delivery = cart.shipping_methods?.length ? (Number(cart.shipping_total) ? taka(cart.shipping_total) : 'Free') : option && f.district ? taka(option.amount) : 'Choose district'

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={96}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: M, paddingVertical: S.lg, gap: S.lg }}>
        <View style={card}>
          {step(1, 'Your details')}
          <Field testID="checkout-name" label="Full name" value={f.name} onChangeText={set('name')} error={errors.name} autoComplete="name" textContentType="name" returnKeyType="next" />
          <Field testID="checkout-phone" label="Mobile number" value={f.phone} onChangeText={set('phone')} error={errors.phone} placeholder="01XXXXXXXXX" keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" />
          <T size="s" dim>We text your order updates to this number.</T>
        </View>

        <View style={card}>
          {step(2, 'Delivery address')}
          <View style={{ gap: S.xs }}>
            <T bold size="m">District</T>
            <Pressable testID="checkout-district" accessibilityRole="button" accessibilityLabel={`District, ${f.district || 'not chosen'}`} onPress={() => setPicking(true)}
              style={{ minHeight: 54, borderRadius: R.md, borderWidth: 1, borderColor: errors.district ? C.red : C.line, backgroundColor: '#FFFFFF', paddingHorizontal: S.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <T dim={!f.district}>{f.district || 'Choose district'}</T>
              <Ionicons name="chevron-down" size={20} color={C.ink} />
            </Pressable>
            {!!errors.district && <T size="s" bold color={C.red}>{errors.district}</T>}
          </View>
          <Field label="Area / Thana" value={f.area} onChangeText={set('area')} placeholder={f.district === INSIDE_DHAKA ? 'e.g. Dhanmondi, Mirpur 10' : 'e.g. Sadar, Upazila'} />
          <Field testID="checkout-address" label="Full address" value={f.address} onChangeText={set('address')} error={errors.address} placeholder="House, road, block, landmark" multiline style={{ minHeight: 88, textAlignVertical: 'top' }} />
          <Field label="Note for the rider (optional)" value={f.note} onChangeText={set('note')} />
        </View>

        <Block style={{ padding: S.lg, gap: S.md }}>
          {step(3, 'Your order')}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.md, backgroundColor: '#FFFFFF', borderRadius: R.md, padding: S.md }}>
            <Ionicons name="cash-outline" size={24} color={C.ink} />
            <View style={{ flex: 1 }}>
              <T bold>Cash on delivery</T>
              <T size="s" dim>Pay the rider when your parcel arrives.</T>
            </View>
          </View>
          {row('Items', taka(shelfSubtotal(cart)))}
          {Number(cart.discount_total) > 0 && row('Discount', `−${taka(cart.discount_total)}`)}
          {!!tax && !tax.included && row(tax.name, taka(tax.amount))}
          {row('Delivery', delivery)}
          <View style={{ height: 0.5, backgroundColor: C.line }} />
          {row('Total', taka(cart.total), true)}
          {!!tax && tax.included && <T size="s" dim style={{ textAlign: 'right', fontVariant: ['tabular-nums'] }}>Includes {tax.name} {taka(tax.amount)}</T>}
        </Block>

        <Pressable accessibilityRole="switch" accessibilityState={{ checked: smsOk }} onPress={() => setSmsOk((v) => !v)} style={{ flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.xs }}>
          <View style={{ flex: 1 }}>
            <T bold size="m">Text me reminders and offers</T>
            <T dim size="s">When something on your shelf is running out, or you leave items in the bag. Order updates are always sent.</T>
          </View>
          <Switch value={smsOk} onValueChange={setSmsOk} trackColor={{ true: C.green, false: C.line }} thumbColor="#FFFFFF" />
        </Pressable>
      </ScrollView>

      <View style={{ backgroundColor: C.bg, paddingHorizontal: M, paddingTop: S.md, paddingBottom: insets.bottom + S.md, gap: S.sm }}>
        {!!problem && <T size="s" bold color={C.red}>{problem}</T>}
        <Btn testID="checkout-submit" title={`Place order · ${taka(cart.total)}`} kind="buy" style={{ minHeight: 56 }} loading={busy} onPress={place} />
      </View>

      {/* a list to tap, not 64 names to type */}
      <Modal visible={picking} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setPicking(false)}>
        <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: Platform.OS === 'android' ? insets.top : 0 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: S.lg }}>
            <T size="t" heavy>Choose your district</T>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={12} onPress={() => setPicking(false)}><Ionicons name="close" size={24} color={C.ink} /></Pressable>
          </View>
          <SectionList
            sections={GROUPS}
            keyExtractor={(d) => d}
            stickySectionHeadersEnabled
            renderSectionHeader={({ section }) => <View style={{ backgroundColor: C.paper, paddingHorizontal: S.lg, paddingVertical: S.sm }}><T size="s" bold>{section.title.toUpperCase()}</T></View>}
            renderItem={({ item }) => (
              <Pressable accessibilityRole="button" onPress={() => { set('district')(item); setPicking(false); Haptics.selectionAsync() }}
                style={({ pressed }) => ({ minHeight: 52, paddingHorizontal: S.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: pressed ? C.paper : C.bg })}>
                <T bold={item === f.district}>{item}</T>
                {item === f.district && <Ionicons name="checkmark" size={20} color={C.green} />}
              </Pressable>
            )}
          />
        </View>
      </Modal>
    </KeyboardAvoidingView>
  )
}

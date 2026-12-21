import AsyncStorage from '@react-native-async-storage/async-storage'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, SectionList, Switch, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Block, Btn, Field, Niche, Notice, ScreenStatusBar, Skeleton, T, useLoad } from '@/components/ui'
import { api, normalizeBdPhone, rememberOrder, shelfSubtotal, taka, taxLine } from '@/lib/api'
import { DIVISIONS, INSIDE_DHAKA, divisionOf } from '@/lib/districts'
import { useShop } from '@/lib/store'
import { C, M, R, S } from '@/lib/theme'

const COD = 'pp_system_default'
// the last details used on this phone, so the next order starts filled in (the website keeps the same in localStorage)
const SAVED = 'kc-checkout-details'
const GROUPS = [{ title: 'Inside Dhaka', data: [INSIDE_DHAKA] }, ...DIVISIONS.map((d) => ({ title: `${d.division} division`, data: d.districts }))]

/** One-page cash-on-delivery checkout, the same steps the website takes: details, delivery, payment, place order. */
export default function Checkout() {
  const insets = useSafeAreaInsets()
  const { cart, setCart, reset, signedIn } = useShop()
  const [f, setF] = useState({ name: '', phone: '', district: '', area: '', address: '', note: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  // the same consent the website asks for: offers and reminders by SMS (order updates are always sent)
  const [smsOk, setSmsOk] = useState(false)
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  // a signed-in customer's real e-mail goes on the order; guests get the phone-based placeholder
  const [email, setEmail] = useState('')
  // the form shows only while details are missing or being changed; a complete address is one tappable "Deliver to" card
  const [start, setStart] = useState<boolean | null>(null) // null until the saved details are read; then true when something is missing
  const [edit, setEdit] = useState<boolean | null>(null) // set once the shopper taps Change (or a check fails): from then on it wins
  const editing = edit ?? start
  const [noteOpen, setNoteOpen] = useState(false)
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

  // start filled in: this phone's last order first, then the signed-in account's saved address and last order, then name and number. Never overwrites what is typed.
  useEffect(() => {
    let gone = false
    ;(async () => {
      const saved = JSON.parse((await AsyncStorage.getItem(SAVED).catch(() => null)) || 'null') || {}
      const me = signedIn ? await api<{ customer: any }>('/store/customers/me').then((r) => r.customer, () => null) : null
      // the delivery address of the account's latest order, for an account that never saved one
      const last = signedIn ? await api<{ orders: any[] }>('/store/orders?limit=1&order=-created_at&fields=*shipping_address').then((r) => r.orders?.[0]?.shipping_address, () => null) : null
      if (gone) return
      const a = me?.addresses?.find((x: any) => x.is_default_shipping) || me?.addresses?.[0] || (last?.address_1 && last?.city ? last : null)
      const mine = {
        // the account's name first: an old order's address may hold only a first name
        name: [me?.first_name, me?.last_name].filter(Boolean).join(' ') || [a?.first_name, a?.last_name].filter(Boolean).join(' '),
        phone: a?.phone || me?.phone || '',
        district: a?.city || '', area: a?.address_2 || '', address: a?.address_1 || '',
      }
      const v = { name: saved.name || mine.name, phone: saved.phone || mine.phone, district: saved.district || mine.district, address: saved.address || mine.address }
      setStart(!(v.name.trim().length >= 2 && !!normalizeBdPhone(v.phone) && !!v.district && v.address.trim().length >= 5))
      setF((s) => ({
        ...s,
        name: s.name || saved.name || mine.name,
        phone: s.phone || saved.phone || mine.phone,
        district: s.district || saved.district || mine.district,
        area: s.area || saved.area || mine.area,
        address: s.address || saved.address || mine.address,
      }))
      if (me?.email && !/@phone\.invalid$/.test(me.email)) setEmail(me.email)
    })()
    return () => { gone = true }
  }, [signedIn])

  const complete = f.name.trim().length >= 2 && !!normalizeBdPhone(f.phone) && !!f.district && f.address.trim().length >= 5
  if (!cart?.items?.length) return <Notice icon="bag-handle-outline" title="Your bag is empty"><Btn title="Go to the shop" onPress={() => router.navigate('/')} /></Notice>

  const validate = () => {
    const e: Record<string, string> = {}
    if (f.name.trim().length < 2) e.name = 'Please enter your name'
    if (!normalizeBdPhone(f.phone)) e.phone = 'Enter a valid 11-digit mobile number (01XXXXXXXXX)'
    if (!f.district) e.district = 'Please choose your district'
    if (f.address.trim().length < 5) e.address = 'Please write your full address (house, road, area)'
    setErrors(e)
    if (Object.keys(e).length) { setEdit(true); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error) }
    return !Object.keys(e).length
  }

  const place = async () => {
    const phone = normalizeBdPhone(f.phone)
    if (!validate() || !phone) return
    if (!option) return setProblem('Delivery is not available right now. Please try again.')

    setBusy(true)
    setProblem('')
    try {
      const [first, ...rest] = f.name.trim().split(/\s+/)
      const address = { first_name: first, last_name: rest.join(' '), phone, address_1: f.address.trim().slice(0, 250), address_2: f.area.trim().slice(0, 120), city: f.district, province: divisionOf(f.district), postal_code: '', country_code: 'bd' }
      // guests have no e-mail: the placeholder keeps orders grouped by phone and is never mailed
      await api(`/store/carts/${cart.id}`, { body: { email: email || `${phone}@phone.invalid`, shipping_address: address, billing_address: address, metadata: { kc_note: f.note.slice(0, 300), kc_sms_ok: smsOk, kc_phone: phone, kc_source: "app" } } })
      await api(`/store/carts/${cart.id}/shipping-methods`, { body: { option_id: option.id } })
      const { payment_collection } = await api('/store/payment-collections', { body: { cart_id: cart.id } })
      await api(`/store/payment-collections/${payment_collection.id}/payment-sessions`, { body: { provider_id: COD } })
      const res = await api(`/store/carts/${cart.id}/complete`, { method: 'POST' })
      if (res.type !== 'order') throw new Error(res.error?.message || "We couldn't place the order. Please check the details and try again.")
      await rememberOrder(res.order.id, cart.id)
      AsyncStorage.setItem(SAVED, JSON.stringify({ name: f.name.trim(), phone, district: f.district, area: f.area.trim(), address: f.address.trim() })).catch(() => {})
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
  const tabular = { fontVariant: ['tabular-nums' as const] }
  // small grey section label above a card, the way a phone's settings lists do it
  const label = (text: string) => <T size="s" bold dim style={{ letterSpacing: 0.8, marginLeft: S.sm, marginBottom: -S.sm }}>{text.toUpperCase()}</T>
  const row = (name: string, value: string, strong = false) => (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: S.md }}>
      <T bold={strong} dim={!strong} style={{ flex: 1 }}>{name}</T>
      <T bold size={strong ? 'h' : 'b'} style={tabular}>{value}</T>
    </View>
  )
  const tax = taxLine(cart)
  const delivery = cart.shipping_methods?.length ? (Number(cart.shipping_total) ? taka(cart.shipping_total) : 'Free') : option && f.district ? taka(option.amount) : 'Choose district'
  const count = cart.items.reduce((n: number, i: any) => n + Number(i.quantity || 0), 0)

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={96}>
      <ScreenStatusBar style="dark" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: M, paddingTop: S.sm, paddingBottom: S.xxl, gap: S.xl }}>
        <View style={{ gap: S.md }}>
          {label('Deliver to')}
          {editing === null ? (
            <View style={[card, { gap: S.md }]}><Skeleton width="55%" /><Skeleton /></View>
          ) : !editing ? (
            <Pressable testID="checkout-summary" accessibilityRole="button" accessibilityLabel="Change delivery details" onPress={() => setEdit(true)}
              style={({ pressed }) => [card, { flexDirection: 'row', alignItems: 'center', gap: S.md, opacity: pressed ? 0.75 : 1 }]}>
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="location" size={22} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <T bold numberOfLines={1}>{f.name.trim()} · {normalizeBdPhone(f.phone)}</T>
                <T size="m" dim numberOfLines={3}>{[f.address.trim(), f.area.trim(), f.district].filter(Boolean).join(', ')}</T>
              </View>
              <T bold color={C.greenText}>Change</T>
            </Pressable>
          ) : (
            <View style={card}>
              <Field testID="checkout-name" label="Full name" value={f.name} onChangeText={set('name')} error={errors.name} autoComplete="name" textContentType="name" returnKeyType="next" />
              <Field testID="checkout-phone" label="Mobile number" value={f.phone} onChangeText={set('phone')} error={errors.phone} placeholder="01XXXXXXXXX" keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" />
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
              <T size="s" dim>We call this number to confirm your order, and the rider calls it on delivery.</T>
              {complete && <Btn title="Use these details" kind="soft" icon="checkmark" iconFirst onPress={() => { if (validate()) setEdit(false) }} />}
            </View>
          )}
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: noteOpen }} onPress={() => setNoteOpen((v) => !v)}
            style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.sm }}>
            <Ionicons name="chatbubble-ellipses-outline" size={20} color={C.greenText} />
            <T bold color={C.greenText} style={{ flex: 1 }}>{f.note && !noteOpen ? `Note: ${f.note}` : 'Add a note for the rider'}</T>
            <Ionicons name={noteOpen ? 'chevron-up' : 'chevron-forward'} size={18} color={C.ink60} />
          </Pressable>
          {noteOpen && <Field label="Note for the rider (optional)" value={f.note} onChangeText={set('note')} />}
        </View>

        <View style={{ gap: S.md }}>
          {label('Payment')}
          {/* one method today, drawn as a chosen one: the same row will take bKash and card when they open */}
          <View style={[card, { flexDirection: 'row', alignItems: 'center', gap: S.md, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: C.green }]}>
            <Ionicons name="cash-outline" size={26} color={C.ink} />
            <View style={{ flex: 1 }}>
              <T bold>Cash on delivery</T>
              <T size="s" dim>Pay the rider when your parcel arrives.</T>
            </View>
            <Ionicons name="checkmark-circle" size={26} color={C.green} />
          </View>
        </View>

        <View style={{ gap: S.md }}>
          {label(`Order summary · ${count} ${count === 1 ? 'item' : 'items'}`)}
          <Block style={{ padding: S.lg, gap: S.md }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm }}>
              {cart.items.map((i: any) => (
                <View key={i.id}>
                  <Niche source={i.thumbnail} w={128} style={{ width: 56, height: 72 }} />
                  {Number(i.quantity) > 1 && (
                    <View style={{ position: 'absolute', top: -4, right: -4, minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 5, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
                      <T size="s" bold color="#FFFFFF" style={{ lineHeight: 18 }}>{i.quantity}</T>
                    </View>
                  )}
                </View>
              ))}
            </ScrollView>
            {row('Items', taka(shelfSubtotal(cart)))}
            {Number(cart.discount_total) > 0 && row('Discount', `−${taka(cart.discount_total)}`)}
            {!!tax && !tax.included && row(tax.name, taka(tax.amount))}
            {row('Delivery', delivery)}
            <View style={{ height: 0.5, backgroundColor: C.line }} />
            {row('Total', taka(cart.total), true)}
            {!!tax && tax.included && <T size="s" dim style={[{ textAlign: 'right' }, tabular]}>Includes {tax.name} {taka(tax.amount)}</T>}
          </Block>
        </View>

        <Pressable accessibilityRole="switch" accessibilityState={{ checked: smsOk }} onPress={() => setSmsOk((v) => !v)} style={{ flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.xs }}>
          <View style={{ flex: 1 }}>
            <T bold size="m">Text me reminders and offers</T>
            <T dim size="s">When something on your shelf is running out, or you leave items in the bag. Order updates are always sent.</T>
          </View>
          <Switch value={smsOk} onValueChange={setSmsOk} trackColor={{ true: C.green, false: C.line }} thumbColor="#FFFFFF" />
        </Pressable>
      </ScrollView>

      {/* the total stays in view next to the one button that buys */}
      <View style={{ backgroundColor: C.bg, borderTopWidth: 0.5, borderTopColor: C.line, paddingHorizontal: M, paddingTop: S.md, paddingBottom: insets.bottom + S.md, gap: S.sm }}>
        {!!problem && <T size="s" bold color={C.red}>{problem}</T>}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.lg }}>
          <View>
            <T size="s" dim>Total · pay on delivery</T>
            <T size="t" heavy style={tabular}>{taka(cart.total)}</T>
          </View>
          <Btn testID="checkout-submit" title="Place order" kind="buy" style={{ flex: 1, minHeight: 56 }} loading={busy} onPress={place} />
        </View>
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

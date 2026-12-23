import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { KeyboardAvoidingView, Pressable, ScrollView, Switch, TextInput, View, type ScrollViewInstance, type TextInputInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon } from '@/components/icon'
import { Photo } from '@/components/products'
import { Bar, Btn, Card, Chip, Field, Foot, H, Notice, Rail, ScreenStatusBar, Sheet, Skeleton, Sums, T, Title, tabular } from '@/components/ui'
import { api, normalizeBdPhone, rememberOrder, shelfSubtotal, taka, taxLine } from '@/lib/api'
import { DIVISIONS, INSIDE_DHAKA, divisionOf } from '@/lib/districts'
import { arrival, useDelivery } from '@/lib/shop'
import { useShop } from '@/lib/store'
import { C, F, FONT, M, R, S } from '@/lib/theme'
import { useLoad } from '@/lib/use-load'

const COD = 'pp_system_default'
// the last details used on this phone, so the next order starts filled in (the website keeps the same in localStorage)
const SAVED = 'kc-checkout-details'
/** One tap for what people tell a rider most; each writes its sentence into the note. */
const NOTES = ['Call before coming', 'Leave with the guard', 'After 5 pm']

const Step = ({ n, title, children }: { n: number; title: string; children: ReactNode }) => (
  <View style={{ gap: 14 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.md }}>
      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}><T bold color={C.lime}>{n}</T></View>
      <H size={28} head>{title}</H>
    </View>
    {children}
  </View>
)
/** A choice drawn as a card: a ring that fills when it is the one. */
const Choice = ({ on, title, sub, right, onPress }: { on: boolean; title: string; sub: string; right?: ReactNode; onPress?: () => void }) => (
  <Pressable accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={`${title}. ${sub}`} disabled={!onPress} onPress={onPress}
    style={({ pressed }) => ({ minHeight: 74, borderRadius: 20, backgroundColor: C.card, borderWidth: on ? 2 : 1, borderColor: on ? C.ink : C.edge, paddingHorizontal: S.lg, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: S.md, opacity: pressed ? 0.8 : 1 })}>
    <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: on ? 8 : 2, borderColor: on ? C.green : '#9FB0A5' }} />
    <View style={{ flex: 1 }}><T bold>{title}</T><T dim size="s">{sub}</T></View>
    {right}
  </Pressable>
)

/** Cash on delivery on one page, the same steps as the website: who, where, how to pay. */
export default function Checkout() {
  const { cart, setCart, reset, signedIn } = useShop()
  const rules = useDelivery()
  const [f, setF] = useState({ name: '', phone: '', district: '', area: '', address: '', note: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  // the same consent the website asks for: reminders and offers
  const [smsOk, setSmsOk] = useState(false)
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  // a signed-in customer's real e-mail goes on the order; guests get the phone-based placeholder
  const [email, setEmail] = useState('')
  // the boxes show only while details are missing or being changed; a complete address is one card to look over
  const [start, setStart] = useState<boolean | null>(null) // null until the saved details are read; then true when something is missing
  const [edit, setEdit] = useState<boolean | null>(null) // set once the shopper taps Change (or a check fails): from then on it wins
  const editing = edit ?? start
  const scroll = useRef<ScrollViewInstance>(null)
  const phoneBox = useRef<TextInputInstance>(null)
  const areaBox = useRef<TextInputInstance>(null)
  const set = (k: keyof typeof f) => (v: string) => { setF((s) => ({ ...s, [k]: v })); setErrors((e) => ({ ...e, [k]: '' })) }

  const options = useLoad(() => api<{ shipping_options: any[] }>(`/store/shipping-options?cart_id=${cart?.id}`).then((r) => r.shipping_options), `${cart?.id}:${cart?.item_total}`)
  const byName = (word: string) => options.data?.find((o) => o.name.toLowerCase().includes(word))
  // "Dhaka City" takes the Inside Dhaka option, every other district the Outside Dhaka one
  const option = useMemo(() => {
    const find = (word: string) => options.data?.find((o) => o.name.toLowerCase().includes(word))
    return (f.district === INSIDE_DHAKA ? find('inside') : find('outside')) || options.data?.[0]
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
        // a number typed at sign-up is kept apart until it is proven (backend/src/lib/customer-guard.ts); it is fine as a start here
        phone: a?.phone || me?.phone || me?.metadata?.kc_phone_unverified || '',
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

  if (!cart?.items?.length) return <View style={{ flex: 1 }}><ScreenStatusBar style="dark" /><Bar /><Notice icon="bag" title="Your bag is empty"><Btn title="Go to the shop" onPress={() => router.navigate('/')} style={{ alignSelf: 'stretch' }} /></Notice></View>

  const validate = () => {
    const e: Record<string, string> = {}
    if (f.name.trim().length < 2) e.name = 'Please write your name'
    if (!normalizeBdPhone(f.phone)) e.phone = 'Write an 11-digit mobile number (01XXXXXXXXX)'
    if (f.address.trim().length < 5) e.address = 'Please write your house, road and landmark'
    if (!f.district) e.district = 'Choose your district'
    setErrors(e)
    if (Object.keys(e).length) { setEdit(true); scroll.current?.scrollTo({ y: e.name || e.phone ? 100 : 340 }); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error) }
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
      await api(`/store/carts/${cart.id}`, { body: { email: email || `${phone}@phone.invalid`, shipping_address: address, billing_address: address, metadata: { kc_note: f.note.trim().slice(0, 300), kc_sms_ok: smsOk, kc_phone: phone, kc_source: 'app' } } })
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

  const tax = taxLine(cart)
  const inside = f.district === INSIDE_DHAKA
  const count = cart.items.reduce((n: number, i: any) => n + Number(i.quantity || 0), 0)
  const fee = cart.shipping_methods?.length ? Number(cart.shipping_total) : f.district && option ? Number(option.amount) : null
  const cost = (word: 'inside' | 'outside') => { const n = byName(word)?.amount ?? (word === 'inside' ? rules?.inside_fee : rules?.outside_fee); return n == null ? '' : Number(n) ? taka(n) : 'Free' }
  const rows: [string, string][] = [['Products', taka(shelfSubtotal(cart))]]
  if (Number(cart.discount_total) > 0) rows.push(['Discount', `−${taka(cart.discount_total)}`])
  if (tax && !tax.included) rows.push([tax.name, taka(tax.amount)])
  rows.push([f.district ? `Delivery, ${inside ? 'inside' : 'outside'} Dhaka` : 'Delivery', fee === null ? 'Choose your district' : fee ? taka(fee) : 'Free'])
  const toggleNote = (t: string) => set('note')(f.note.includes(t) ? f.note.split('. ').filter((x) => x !== t).join('. ') : [f.note.trim(), t].filter(Boolean).join('. '))

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScreenStatusBar style="dark" />
      <Bar />
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: M, paddingBottom: S.xl, gap: 28 }}>
        <View style={{ gap: S.lg }}>
          <Title>Checkout</Title>
          <Pressable accessibilityRole="button" accessibilityLabel={`${count} item${count === 1 ? '' : 's'}, ${taka(shelfSubtotal(cart))}. Back to the bag.`} onPress={() => router.navigate('/bag')}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: S.md, borderRadius: R.lg, backgroundColor: C.sage, paddingVertical: 10, paddingHorizontal: 14, opacity: pressed ? 0.7 : 1 })}>
            <View style={{ flexDirection: 'row' }}>{cart.items.slice(0, 3).map((i: any, n: number) => <Photo key={i.id} source={i.thumbnail} size={52} w={128} radius={26} inset={0.18} style={{ borderWidth: 3, borderColor: C.sage, marginLeft: n ? -16 : 0 }} />)}</View>
            <T bold style={{ flex: 1 }}>{count} item{count === 1 ? '' : 's'}</T><H size={24} color={C.ink} style={tabular}>{taka(shelfSubtotal(cart))}</H><Icon name="caret-right" size={16} color={C.muted} />
          </Pressable>
        </View>

        {editing === null ? <View style={{ gap: S.md }}><Skeleton height={32} width="60%" /><Skeleton height={54} /><Skeleton height={54} /></View> : !editing ? (
          <Step n={1} title="Deliver to">
            <Card>
              <Pressable testID="checkout-summary" accessibilityRole="button" accessibilityLabel="Change delivery details" onPress={() => setEdit(true)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: S.md, opacity: pressed ? 0.6 : 1 })}>
                <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' }}><Icon name="map-pin" size={24} /></View>
                <View style={{ flex: 1, gap: 2 }}><T bold>{f.name.trim()}</T><T dim size="s">{[f.address.trim(), f.area.trim(), f.district].filter(Boolean).join(', ')}</T><T dim size="s">{normalizeBdPhone(f.phone)}</T></View>
                <T bold color={C.link}>Change</T>
              </Pressable>
            </Card>
          </Step>
        ) : (
          <>
            <Step n={1} title="Who is it for?">
              <Field testID="checkout-name" label="Full name" icon="user" value={f.name} onChangeText={set('name')} error={errors.name} autoComplete="name" textContentType="name" returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => phoneBox.current?.focus()} />
              <Field ref={phoneBox} testID="checkout-phone" label="Mobile number" icon="phone" value={f.phone} onChangeText={set('phone')} error={errors.phone} note="The rider calls this number" placeholder="01XXXXXXXXX" keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber"
                right={normalizeBdPhone(f.phone) ? <View style={{ width: 28, height: 28, borderRadius: 14, marginRight: S.sm, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={15} color="#FFFFFF" /></View> : undefined} />
            </Step>
            <Step n={2} title="Where to?">
              <Field testID="checkout-address" label="House, road, landmark" icon="map-pin" value={f.address} onChangeText={set('address')} error={errors.address} placeholder="House 00, Road 00" autoComplete="street-address" returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => areaBox.current?.focus()} />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}><Field ref={areaBox} testID="checkout-area" label="Area" value={f.area} onChangeText={set('area')} placeholder={inside ? 'Dhanmondi' : 'Sadar'} returnKeyType="done" /></View>
                <View style={{ flex: 1, gap: 6 }}>
                  <T semi size="s">District</T>
                  <Pressable testID="checkout-district" accessibilityRole="button" accessibilityLabel={`District, ${f.district || 'not chosen'}`} onPress={() => setPicking(true)}
                    style={{ minHeight: 54, borderRadius: 16, borderWidth: errors.district ? 2 : 1.5, borderColor: errors.district ? C.red : C.edge, backgroundColor: C.card, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
                    <T semi={!!f.district} dim={!f.district} numberOfLines={1} style={{ flex: 1 }}>{f.district || 'Choose'}</T><Icon name="caret-down" size={16} color={C.muted} />
                  </Pressable>
                  {!!errors.district && <T semi size="s" color={C.red}>{errors.district}</T>}
                </View>
              </View>
            </Step>
          </>
        )}

        <View style={{ gap: S.sm }}>
          <T semi size="s">Delivery</T>
          <Choice on={inside} title="Inside Dhaka" sub={`Arrives ${arrival('inside')}`} right={<H size={24} color={C.ink} style={tabular}>{cost('inside')}</H>} onPress={() => { set('district')(INSIDE_DHAKA); Haptics.selectionAsync() }} />
          <Choice on={!!f.district && !inside} title="Outside Dhaka" sub={f.district && !inside ? `${f.district}, arrives ${arrival('outside')}` : `Arrives ${arrival('outside')}`} right={<H size={24} color={C.ink} style={tabular}>{cost('outside')}</H>} onPress={() => setPicking(true)} />
          <T semi size="s" style={{ marginTop: S.md }}>Tell the rider</T>
          <Rail gap={S.sm}>{NOTES.map((t) => <Chip key={t} title={t} on={f.note.includes(t)} onPress={() => toggleNote(t)} />)}</Rail>
          <TextInput accessibilityLabel="Note for the rider (optional)" placeholder="Or write it yourself" placeholderTextColor={C.muted} value={f.note} onChangeText={set('note')} maxLength={300} style={{ minHeight: 50, borderRadius: 16, borderWidth: 1.5, borderColor: C.edge, backgroundColor: C.card, paddingHorizontal: S.lg, paddingVertical: 0, fontFamily: FONT.medium, fontSize: F.b, color: C.ink }} />
        </View>

        <Step n={editing ? 3 : 2} title="How will you pay?">
          <Choice on title="Cash on delivery" sub="Pay the rider when it arrives" right={<Icon name="hand-coins" size={26} color={C.green} />} />
          <View style={{ paddingHorizontal: S.xs, paddingTop: S.sm }}>
            <Sums rows={rows} total={['To pay', taka(cart.total)]} />
            {tax?.included ? <T dim size="s" style={{ textAlign: 'right' }}>Includes {tax.name} {taka(tax.amount)}</T> : null}
          </View>
          <Pressable accessibilityRole="switch" accessibilityState={{ checked: smsOk }} onPress={() => setSmsOk((v) => !v)} style={{ flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.xs, minHeight: 56 }}>
            <View style={{ flex: 1 }}><T semi>Send me reminders and offers</T><T dim size="s">When a pack is running out, or there is a sale</T></View>
            <Switch value={smsOk} onValueChange={setSmsOk} trackColor={{ true: C.green, false: '#C6D0C8' }} thumbColor="#FFFFFF" />
          </Pressable>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: S.xs }}><Icon name="seal-check" size={22} color={C.green} /><T dim size="s">Every product is 100% original</T></View>
        </Step>
      </ScrollView>
      <Foot>
        {!!problem && <T semi size="s" color={C.red}>{problem}</T>}
        <Btn testID="checkout-submit" title="Place order" sub="Cash on delivery" kind="green" price={taka(cart.total)} loading={busy} onPress={place} />
      </Foot>
      <Districts visible={picking} value={f.district} onClose={() => setPicking(false)} onPick={(d) => { set('district')(d); setPicking(false); Haptics.selectionAsync() }} cost={cost} />
    </KeyboardAvoidingView>
  )
}

/** The districts to tap, with a box to find one by its first letters. Dhaka City stands first. */
function Districts({ visible, value, onClose, onPick, cost }: { visible: boolean; value: string; onClose: () => void; onPick: (d: string) => void; cost: (w: 'inside' | 'outside') => string }) {
  const [q, setQ] = useState('')
  const insets = useSafeAreaInsets()
  const close = () => { setQ(''); onClose() }
  const word = q.trim().toLowerCase()
  const all = useMemo(() => DIVISIONS.flatMap((d) => d.districts).sort((a, b) => a.localeCompare(b)), [])
  const near = ['Dhaka (outside the city)']
  const found = [INSIDE_DHAKA, ...all].filter((d) => d.toLowerCase().includes(word))
  const row = (d: string, sub?: string) => (
    <Pressable key={d} accessibilityRole="button" accessibilityLabel={d} accessibilityState={{ selected: d === value }} onPress={() => { setQ(''); onPick(d) }} style={({ pressed }) => ({ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: S.md, borderBottomWidth: 1, borderBottomColor: C.line, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ flex: 1 }}><T bold={d === value} semi={!!sub}>{d}</T>{!!sub && <T dim size="s">{sub}</T>}</View>
      {d === value && <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={15} color="#FFFFFF" /></View>}
    </Pressable>
  )
  const group = { borderRadius: R.lg, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, paddingHorizontal: S.lg } as const
  return (
    <Sheet visible={visible} onClose={close} title="Your district" full>
      <View style={{ marginHorizontal: M, height: 54, borderRadius: 27, borderWidth: 2, borderColor: C.green, backgroundColor: C.card, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: S.lg }}>
        <Icon name="magnifying-glass" size={19} />
        <TextInput accessibilityLabel="Find your district" placeholder="Type a few letters" placeholderTextColor={C.muted} value={q} onChangeText={setQ} autoCorrect={false} style={{ flex: 1, height: 50, paddingVertical: 0, fontFamily: FONT.medium, fontSize: F.b, color: C.ink }} />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: M, paddingTop: S.lg, paddingBottom: insets.bottom + S.xl, gap: 10 }}>
        {word ? found.length ? <View style={group}>{found.map((d) => row(d))}</View> : <T dim style={{ textAlign: 'center', paddingVertical: S.xl }}>No district with those letters. Try fewer.</T> : (
          <>
            <View style={group}>{row(INSIDE_DHAKA, `${cost('inside')}, arrives ${arrival('inside')}`)}{near.map((d) => row(d, `${cost('outside')}, arrives ${arrival('outside')}`))}</View>
            <T bold style={{ marginTop: S.sm }}>All districts</T>
            <View style={group}>{all.filter((d) => !near.includes(d)).map((d) => row(d))}</View>
          </>
        )}
      </ScrollView>
    </Sheet>
  )
}

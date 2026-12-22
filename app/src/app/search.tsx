import AsyncStorage from '@react-native-async-storage/async-storage'
import { useEffect, useState } from 'react'
import { Keyboard, Pressable, ScrollView, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Disc } from '@/components/art'
import { openCategory } from '@/components/browse'
import { Icon } from '@/components/icon'
import { ProductLine, ProductRail } from '@/components/products'
import { Btn, Chip, H, Notice, Round, ScreenStatusBar, Section, Skeleton, T, back } from '@/components/ui'
import { INTIMATE, listCategories, listProducts } from '@/lib/api'
import { newest } from '@/lib/catalog'
import { callShop, messageShop, useContact } from '@/lib/shop'
import { C, F, FONT, M, R, S, TINT } from '@/lib/theme'
import { useLoad } from '@/lib/use-load'

const RECENT = 'kc-recent-searches'
const IDEAS = ['Vitamin C', 'Sunscreen', 'Biotin', 'Omega 3', 'Hair serum', 'Collagen']

export default function Search() {
  const insets = useSafeAreaInsets()
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [recent, setRecent] = useState<string[]>([])
  useEffect(() => { AsyncStorage.getItem(RECENT).then((v) => v && setRecent(JSON.parse(v))).catch(() => {}) }, [])
  // wait until typing pauses before searching
  useEffect(() => { const t = setTimeout(() => setQ(text.trim()), 300); return () => clearTimeout(t) }, [text])
  const found = useLoad(() => (q ? listProducts({ q, limit: 40 }) : Promise.resolve(null)), q)
  const fresh = useLoad(newest, '', 'newest')
  const cats = useLoad(listCategories, '', 'cats')
  const contact = useContact()

  const keep = (list: string[]) => { setRecent(list); AsyncStorage.setItem(RECENT, JSON.stringify(list)).catch(() => {}) }
  const remember = () => { if (q.length > 1) keep([q, ...recent.filter((r) => r.toLowerCase() !== q.toLowerCase())].slice(0, 6)) }
  const look = (words: string) => { setText(words); setQ(words); Keyboard.dismiss() }
  // while the next word is looked up the list from before stays, a little paler
  const waiting = text.trim() !== q || found.loading
  const products = found.data?.products || []

  const browse = (
    <View style={{ gap: S.sm }}>
      <Section title="Browse" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm }}>{(cats.data || []).filter((c) => c.handle !== INTIMATE).map((c) => <Chip key={c.id} title={c.name} role="link" onPress={() => openCategory(c.handle)} />)}</View>
    </View>
  )
  const ask = contact.whatsapp ? { title: 'Ask on WhatsApp', icon: 'whatsapp-logo' as const, go: () => messageShop(`Hello, do you have "${q}"?`) } : { title: 'Call and ask us', icon: 'phone' as const, go: callShop }

  return (
    <View style={{ flex: 1, paddingTop: insets.top + S.sm }}>
      <ScreenStatusBar style="dark" />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingHorizontal: M, paddingBottom: S.sm }}>
        <Round icon="caret-left" label="Back" bg="transparent" onPress={back} />
        <View style={{ flex: 1, height: 54, borderRadius: 27, borderWidth: 2, borderColor: C.green, backgroundColor: C.card, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: S.lg, paddingRight: S.xs }}>
          <Icon name="magnifying-glass" size={20} />
          <TextInput accessibilityLabel="Search products" placeholder="Search for a product" placeholderTextColor={C.muted} autoFocus value={text} onChangeText={setText} onSubmitEditing={() => { setQ(text.trim()); remember() }} returnKeyType="search" autoCorrect={false}
            style={{ flex: 1, height: 50, paddingVertical: 0, fontFamily: FONT.medium, fontSize: F.b, color: C.ink }} />
          {!!text && <Round icon="x" label="Clear search" bg="transparent" size={44} onPress={() => setText('')} />}
        </View>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" onScrollBeginDrag={remember} contentContainerStyle={{ paddingHorizontal: M, paddingTop: S.sm, paddingBottom: insets.bottom + S.xxl, gap: S.xl }}>
        {!q ? (
          <>
            {recent.length > 0 && (
              <View>
                <Section title="Lately" more="Clear" onMore={() => keep([])} />
                {recent.map((r) => (
                  <Pressable key={r} accessibilityRole="button" accessibilityLabel={`Search again for ${r}`} onPress={() => look(r)} style={({ pressed }) => ({ height: 52, flexDirection: 'row', alignItems: 'center', gap: 14, borderBottomWidth: 1, borderBottomColor: C.line, opacity: pressed ? 0.6 : 1 })}>
                    <Icon name="clock-counter-clockwise" size={19} color={C.muted} /><T style={{ flex: 1 }} numberOfLines={1}>{r}</T><Icon name="arrow-up-left" size={17} color={C.muted} />
                  </Pressable>
                ))}
              </View>
            )}
            <View style={{ gap: S.sm }}>
              <Section title="Try one of these" />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm }}>{IDEAS.map((w) => <Chip key={w} title={w} onPress={() => look(w)} />)}</View>
            </View>
            <ProductRail title="New in" products={(fresh.data || []).slice(0, 10)} loading={fresh.loading} />
            {browse}
          </>
        ) : waiting && !products.length ? (
          <View accessibilityLabel="Searching" style={{ gap: S.md }}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} height={88} radius={R.md} />)}</View>
        ) : found.error && !products.length ? (
          <Notice icon="wifi-slash" title="Search is not working" body={found.error}><Btn title="Try again" onPress={found.reload} style={{ alignSelf: 'stretch' }} /></Notice>
        ) : products.length ? (
          <View style={{ opacity: waiting ? 0.5 : 1 }}>
            <Section title={`${found.data!.count} product${found.data!.count === 1 ? '' : 's'}`} />
            {products.map((p) => <ProductLine key={p.id} p={p} words={q} />)}
            {found.data!.count > products.length && <T dim size="s" style={{ paddingTop: S.md }}>Showing the first {products.length}. Type more of the name to find the right one.</T>}
            <Pressable accessibilityRole="button" onPress={ask.go} style={({ pressed }) => ({ marginTop: S.xl, borderRadius: R.lg, backgroundColor: C.sage, padding: S.lg, flexDirection: 'row', alignItems: 'center', gap: S.md, opacity: pressed ? 0.7 : 1 })}>
              <Icon name={ask.icon} size={28} color={C.green} />
              <View style={{ flex: 1 }}><T bold>Looking for something else?</T><T dim size="s">Ask us and we will tell you if we have it.</T></View>
              <Icon name="caret-right" size={16} />
            </Pressable>
          </View>
        ) : (
          <>
            <View style={{ borderRadius: 30, backgroundColor: TINT.cream.bg, overflow: 'hidden', padding: 20, paddingTop: S.xl, gap: S.md }}>
              <Disc size={170} color={TINT.cream.soft} style={{ right: -40, top: -40 }} />
              <View style={{ position: 'absolute', right: 26, top: 26 }}><Icon name="magnifying-glass" size={64} color="#E4B93C" /></View>
              <H size={36} head style={{ width: '68%' }}>We could not find that one</H>
              <T>Check the spelling, or ask us by name. We will tell you if we can get it.</T>
              <Btn title={ask.title} icon={ask.icon} onPress={ask.go} style={{ marginTop: S.xs }} />
            </View>
            <ProductRail title="New in" products={(fresh.data || []).slice(0, 10)} loading={fresh.loading} />
            {browse}
          </>
        )}
      </ScrollView>
    </View>
  )
}

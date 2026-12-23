import { router } from 'expo-router'
import { RefreshControl, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Disc } from '@/components/art'
import { Icon } from '@/components/icon'
import { ShelfCard } from '@/components/shelf-card'
import { Btn, H, Notice, ScreenStatusBar, Scroller, Section, Skeleton, T, Title, useTabPad } from '@/components/ui'
import { LOW_DAYS } from '@/lib/shelf'
import { useShop } from '@/lib/store'
import { C, M, R, S, TINT } from '@/lib/theme'
import { useShelf } from '@/lib/use-shelf'

/** What the customer bought, counting down the days each pack has left (`lib/shelf.ts`). The ones that end soon come first, with one tap to buy again. */
export default function Shelf() {
  const top = useSafeAreaInsets().top
  const pad = useTabPad()
  const { ready, signedIn } = useShop()
  const shelf = useShelf()
  const items = shelf.data?.items || []
  const low = items.filter((i) => i.daysLeft !== null && i.daysLeft <= LOW_DAYS)
  const plenty = items.filter((i) => i.daysLeft !== null && i.daysLeft > LOW_DAYS)
  const unknown = items.filter((i) => i.daysLeft === null)
  const week = low.filter((i) => i.daysLeft! <= 7).length

  if (ready && !items.length && !shelf.loading) return shelf.error
    ? <View style={{ flex: 1, paddingTop: top + S.xxl }}><Notice icon="wifi-slash" title="Your shelf did not load" body={shelf.error}><Btn title="Try again" onPress={shelf.reload} style={{ alignSelf: 'stretch' }} /></Notice></View>
    : <Empty signedIn={signedIn} />
  return (
    <Scroller contentContainerStyle={{ paddingTop: top + S.lg, paddingHorizontal: M, paddingBottom: pad, gap: 10 }} refreshControl={<RefreshControl refreshing={shelf.loading && items.length > 0} onRefresh={shelf.reload} tintColor={C.green} colors={[C.green]} progressViewOffset={top} />}>
      <ScreenStatusBar style="dark" />
      <View style={{ paddingBottom: S.sm }}><Title sub="What you bought, and how long it lasts.">Your shelf</Title></View>
      {!items.length ? [0, 1, 2].map((i) => <Skeleton key={i} height={108} radius={R.lg} />) : (
        <>
          {low.length > 0 && (
            <View style={{ borderRadius: 26, backgroundColor: TINT.pink.bg, padding: S.lg, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' }}><Icon name="clock" size={26} color={C.red} /></View>
              <View style={{ flex: 1, gap: S.xs }}><H size={24}>{week ? `${week} run${week === 1 ? 's' : ''} out this week` : `${low.length} running low`}</H><T size="s">Order now, before the pack ends.</T></View>
            </View>
          )}
          {low.map((i) => <ShelfCard key={i.product.id} item={i} buy />)}
          {plenty.length > 0 && <Section title="Plenty left" />}
          {plenty.map((i) => <ShelfCard key={i.product.id} item={i} />)}
          {unknown.length > 0 && <Section title={low.length || plenty.length ? 'Also bought' : 'Buy again'} />}
          {unknown.map((i) => <ShelfCard key={i.product.id} item={i} buy />)}
        </>
      )}
    </Scroller>
  )
}

/** Nothing bought yet, or signed out: a shelf with room on it, and the way to fill it. */
function Empty({ signedIn }: { signedIn: boolean }) {
  const { width } = useWindowDimensions()
  const top = useSafeAreaInsets().top
  const gap = { borderRadius: 16, borderWidth: 3, borderStyle: 'dashed' as const, borderColor: 'rgba(14,40,26,0.3)' }
  return (
    <Scroller shade={TINT.blue.bg} contentContainerStyle={{ flexGrow: 1, paddingBottom: useTabPad() }}>
      <ScreenStatusBar style="dark" />
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height: top + 330, backgroundColor: TINT.blue.bg, borderBottomLeftRadius: 40, borderBottomRightRadius: 40, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: S.xxl }}>
        <Disc size={width * 1.15} color={TINT.blue.soft} style={{ left: -width * 0.075, top: 40 }} />
        {[[84, 62, 78], [76, 60, 66]].map((row, j) => (
          <View key={j} style={{ width: width * 0.78, marginTop: S.xl }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-evenly', height: 106 }}>{row.map((w, i) => <View key={i} style={[gap, { width: w, height: 80 + ((i + j) % 3) * 13 }]} />)}</View>
            <View style={{ height: 14, borderRadius: 7, backgroundColor: C.deep, marginTop: 2 }} />
          </View>
        ))}
      </View>
      <View style={{ paddingHorizontal: S.xl, paddingTop: S.xl, gap: S.md }}>
        <H size={42} head style={{ textAlign: 'center' }}>Your shelf is waiting</H>
        <T size="l" dim style={{ textAlign: 'center' }}>{signedIn ? 'After your first order, products show here with the days they have left.' : 'Sign in to see what you bought, with the days each pack has left.'}</T>
      </View>
      <View style={{ paddingHorizontal: M, paddingTop: S.xl, gap: 10, marginTop: 'auto' }}>
        {signedIn ? <Btn title="Find my first product" onPress={() => router.navigate('/')} /> : <><Btn title="Sign in" onPress={() => router.push('/signin')} /><Btn title="Go to the shop" kind="soft" onPress={() => router.navigate('/')} /></>}
      </View>
    </Scroller>
  )
}

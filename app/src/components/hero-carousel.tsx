import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, Dimensions, Linking, ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native'
import { Block, Btn, Sticker, T } from '@/components/ui'
import { media, priceOf, taka, type Banner, type Product } from '@/lib/api'
import { BORDER, C, DROP, S } from '@/lib/theme'

const SITE = (process.env.EXPO_PUBLIC_SITE_URL || 'https://keencares.com').replace(/\/$/, '') + '/bd'
const W = Dimensions.get('window').width
const SLIDE = W - S.lg * 2 // one slide fills the screen between the page margins
const STEP = SLIDE + S.md
const HEIGHT = 248
const EVERY_MS = 5000

/** Where a banner's link goes: products open in the app, everything else on the website. */
function follow(link: string | null) {
  if (!link) return
  const product = link.match(/^\/products\/([^/?#]+)/)
  if (product) return router.push({ pathname: '/product/[handle]', params: { handle: product[1] } })
  Linking.openURL(/^https?:\/\//.test(link) ? link : SITE + link)
}

/**
 * The home page's hero, as on the website: the brand slide, today's best discount, then the banners that are live
 * in admin. It moves on by itself every few seconds, stops once the shopper touches it, and stays still when the
 * phone is set to reduce motion.
 */
export function HeroCarousel({ products, banners }: { products: Product[]; banners: Banner[] }) {
  const scroller = useRef<ScrollView>(null)
  const [at, setAt] = useState(0)
  const [auto, setAuto] = useState(true)

  // the product with the biggest percentage off
  const deal = products.reduce<{ p: Product; off: number } | null>((best, p) => {
    const { now, was } = priceOf(p.variants?.[0])
    const off = was > now ? (was - now) / was : 0
    return off > (best?.off ?? 0) ? { p, off } : best
  }, null)

  const slides = [
    <Block key="brand" color={C.green} style={{ height: HEIGHT }}>
      <View style={{ position: 'absolute', right: -70, top: -40, width: 220, height: 220, borderRadius: 110, backgroundColor: C.lime }} />
      <View style={{ flex: 1, padding: S.xl, justifyContent: 'center', gap: S.sm }}>
        <T size="h" color="#FFFFFF">{'সঠিক পণ্য,\nসঠিক যত্ন'}</T>
        <T bold color="#FFFFFF" style={{ maxWidth: 190 }}>100% original. Cash on delivery.</T>
      </View>
    </Block>,
    deal && (
      <Block key="deal" color={C.lime} label={`Top deal today: ${deal.p.title}`} style={{ height: HEIGHT }}
        onPress={() => router.push({ pathname: '/product/[handle]', params: { handle: deal.p.handle } })}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', padding: S.lg, gap: S.md }}>
          <View style={{ flex: 1, gap: S.sm }}>
            <T size="s" bold>TOP DEAL TODAY</T>
            <T bold numberOfLines={2}>{deal.p.title}</T>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: S.sm }}>
              <T size="h" style={{ fontVariant: ['tabular-nums'] }}>{taka(priceOf(deal.p.variants?.[0]).now)}</T>
              <T dim style={{ textDecorationLine: 'line-through', fontVariant: ['tabular-nums'] }}>{taka(priceOf(deal.p.variants?.[0]).was)}</T>
            </View>
          </View>
          <View>
            <View style={{ width: 120, height: 120, borderRadius: 60, borderWidth: BORDER, borderColor: C.ink, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
              <Image source={deal.p.thumbnail} contentFit="contain" style={{ width: 84, height: 84 }} />
            </View>
            <View style={{ position: 'absolute', left: -S.sm, top: -S.xs }}><Sticker text={`−${Math.round(deal.off * 100)}%`} /></View>
          </View>
        </View>
      </Block>
    ),
    ...banners.map((b) => (
      <Block key={b.id} color={C.paper} label={b.title} onPress={b.link ? () => follow(b.link) : undefined} style={{ height: HEIGHT }}>
        {b.image_mobile ? (
          // a picture made for phones fills the slide
          <Image source={media(b.image_mobile)} contentFit="cover" accessibilityLabel={b.title} style={{ width: '100%', height: '100%' }} />
        ) : (
          // a wide website banner is shown whole, never cropped, with its name underneath
          <>
            <Image source={media(b.image)} contentFit="cover" accessibilityLabel={b.title} style={{ width: '100%', aspectRatio: 4, borderBottomWidth: BORDER, borderColor: C.ink }} />
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.lg }}>
              <T size="t" bold numberOfLines={3} style={{ flex: 1 }}>{b.title}</T>
              {!!b.link && (
                <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
                </View>
              )}
            </View>
          </>
        )}
      </Block>
    )),
  ].filter(Boolean)
  const count = slides.length

  useEffect(() => {
    if (!auto || count < 2) return
    let still = false
    AccessibilityInfo.isReduceMotionEnabled().then((on) => { still = on })
    const t = setInterval(() => {
      if (still) return
      setAt((i) => {
        const next = (i + 1) % count
        scroller.current?.scrollTo({ x: next * STEP, animated: true })
        return next
      })
    }, EVERY_MS)
    return () => clearInterval(t)
  }, [auto, count])

  const onSettle = (e: NativeSyntheticEvent<NativeScrollEvent>) => setAt(Math.round(e.nativeEvent.contentOffset.x / STEP))

  return (
    <View style={{ gap: S.md }}>
      <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={STEP} disableIntervalMomentum
        onScrollBeginDrag={() => setAuto(false)} onMomentumScrollEnd={onSettle} accessibilityRole="adjustable" accessibilityLabel="Offers"
        contentContainerStyle={{ paddingHorizontal: S.lg, gap: S.md - DROP }}>
        {slides.map((slide, i) => <View key={i} style={{ width: SLIDE + DROP }}>{slide}</View>)}
      </ScrollView>
      {count > 1 && (
        <View accessibilityLabel={`Slide ${at + 1} of ${count}`} style={{ flexDirection: 'row', justifyContent: 'center', gap: S.sm }}>
          {slides.map((_, i) => <View key={i} style={{ height: 8, width: i === at ? 28 : 8, borderRadius: 4, backgroundColor: i === at ? C.ink : C.line }} />)}
        </View>
      )}
      <Btn title="Shop now" kind="dark" icon="arrow-forward" style={{ alignSelf: 'center' }} onPress={() => router.navigate('/categories')} />
    </View>
  )
}

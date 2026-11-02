import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useState } from 'react'
import { Linking, Pressable, ScrollView, View, useWindowDimensions } from 'react-native'
import { T, useLoad } from '@/components/ui'
import { SITE, api, listBanners, media, thumb } from '@/lib/api'
import { C, M, R, S } from '@/lib/theme'

const GAP = S.sm

/** Where a poster's link goes: a product or category opens in the app, any other keencares.com page in the browser. */
export async function openLink(link: string | null) {
  if (!link) return
  let path = link
  if (/^https?:\/\//i.test(link)) {
    try {
      const u = new URL(link)
      if (!/(^|\.)keencares\.com$/.test(u.hostname)) return Linking.openURL(link)
      path = u.pathname
    } catch { return }
  }
  path = ('/' + path.replace(/^\/+/, '')).replace(/^\/bd(?=\/|$)/, '')
  const product = path.match(/^\/products\/([^/?#]+)/)
  if (product) return router.push({ pathname: '/product/[handle]', params: { handle: decodeURIComponent(product[1]) } })
  const category = path.match(/^\/categories\/([^/?#]+)/)
  if (category) {
    const found = await api<{ product_categories: any[] }>(`/store/product-categories?handle=${encodeURIComponent(category[1])}&fields=id,name`).then((r) => r.product_categories?.[0], () => null)
    return found ? router.push({ pathname: '/category/[handle]', params: { handle: category[1], id: found.id, name: found.name } }) : Linking.openURL(SITE + path)
  }
  // the shop's own list pages (with or without a ?sort / ?q on the end) are the Shop tab
  if (path === '/' || path.split('?')[0] === '/store') return router.navigate('/')
  return Linking.openURL(SITE + path)
}

/**
 * The posters set up in the admin (Banners): the app-only slot when it has any, else "Near the top, under the big slider", the
 * same ones the website shows. One poster stands still; several slide by themselves and can be swiped. Shows nothing when none is live.
 * The frame takes the shape of the first poster, so posters in one slot should share a ratio.
 */
export function Posters({ tone = 'page' }: { tone?: 'page' | 'field' }) {
  const { data } = useLoad(listBanners, '', 'posters')
  const appOnly = (data || []).filter((b) => b.placement === 'app')
  // at most 5 (more are rarely seen); the slider never slides by itself on a phone, people scroll past before it moves
  const banners = (appOnly.length ? appOnly : (data || []).filter((b) => !b.placement || b.placement === 'after_hero')).slice(0, 5)
  const count = banners.length
  const screen = useWindowDimensions().width - 2 * M
  // with more than one poster the next one peeks in at the edge, so it is clear there is more to swipe to
  const width = count > 1 ? Math.round(screen * 0.9) : screen
  const [ratio, setRatio] = useState(2.4)
  const [index, setIndex] = useState(0)

  if (!count) return null
  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={width + GAP}
        snapToAlignment="start"
        contentContainerStyle={{ gap: GAP, paddingRight: count > 1 ? screen - width : 0 }}
        onMomentumScrollEnd={(e) => setIndex(Math.min(count - 1, Math.round(e.nativeEvent.contentOffset.x / (width + GAP))))}>
        {banners.map((b, i) => (
          <Pressable key={b.id} accessibilityRole={b.link ? 'link' : 'image'} accessibilityLabel={b.title} disabled={!b.link} onPress={() => openLink(b.link)}
            style={({ pressed }) => ({ width, aspectRatio: ratio, borderRadius: R.lg, overflow: 'hidden', backgroundColor: tone === 'field' ? 'rgba(255,255,255,0.12)' : C.paper, opacity: pressed ? 0.85 : 1 })}>
            <Image
              source={thumb(media(b.image_mobile || b.image), 1080)}
              contentFit="cover"
              transition={150}
              style={{ width: '100%', height: '100%' }}
              onLoad={i === 0 ? (e) => { const r = e.source.width / e.source.height; if (r > 0) setRatio(Math.min(4, Math.max(1.25, r))) } : undefined}
            />
          </Pressable>
        ))}
      </ScrollView>
      {count > 1 && (
        // which poster of how many, drawn on the poster itself (dots under it are easy to miss)
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
          style={{ position: 'absolute', right: S.md + (screen - width), bottom: S.sm, paddingHorizontal: S.md, height: 24, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
          <T size="s" bold style={{ fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] }}>{index + 1} / {count}</T>
        </View>
      )}
    </View>
  )
}

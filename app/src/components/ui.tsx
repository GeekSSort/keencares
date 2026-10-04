import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useEffect, useState, type ReactNode } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle } from 'react-native'
import { inStock, priceOf, taka, type Product } from '@/lib/api'
import { useShop } from '@/lib/store'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BORDER, C, DROP, F, FONT, R, S, TAB_BAR, TINTS } from '@/lib/theme'

/** Text in one of the four sizes. `h` is the condensed headline face; `dim` lowers the ink for secondary text. */
export function T({ size = 'b', bold, dim, color, style, ...rest }: TextProps & { size?: keyof typeof F; bold?: boolean; dim?: boolean; color?: string }) {
  const shout = size === 'h'
  // the headline face has a narrow space; the website widens it with word-spacing, which React Native lacks,
  // so a thin space is added after each ordinary one
  const children = shout && typeof rest.children === 'string' ? rest.children.replace(/ /g, ' \u2009') : rest.children
  // line height = the font's own line box (KCShout 1.38em, Hind Siliguri 1.62em); anything tighter cuts the
  // tops and bottoms of letters on phones
  const fontSize = (StyleSheet.flatten(style) as TextStyle | undefined)?.fontSize ?? F[size]
  return (
    <Text
      {...rest}
      style={[{ fontFamily: shout ? FONT.shout : bold ? FONT.bold : FONT.body, fontSize, lineHeight: Math.ceil(fontSize * (shout ? 1.38 : 1.62)), color: color ?? (dim ? C.ink60 : C.ink), letterSpacing: shout ? -0.4 : 0 }, style]}>
      {children}
    </Text>
  )
}

/** The website's block: thick ink border, big radius and a hard offset shadow. Pressing pushes it into the shadow. */
export function Block({ children, color = C.bg, radius = R.lg, drop = DROP, onPress, label, style, outer }: {
  children: ReactNode; color?: string; radius?: number; drop?: number; onPress?: () => void; label?: string; style?: StyleProp<ViewStyle>; outer?: StyleProp<ViewStyle>
}) {
  const face = (pressed: boolean) => (
    <>
      <View style={{ position: 'absolute', left: drop, top: drop, right: 0, bottom: 0, borderRadius: radius, backgroundColor: C.ink }} />
      <View style={[{ borderWidth: BORDER, borderColor: C.ink, borderRadius: radius, backgroundColor: color, overflow: 'hidden', transform: pressed ? [{ translateX: drop / 2 }, { translateY: drop / 2 }] : [] }, style]}>{children}</View>
    </>
  )
  const pad = [{ paddingRight: drop, paddingBottom: drop }, outer]
  return onPress
    ? <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={pad}>{({ pressed }) => face(pressed)}</Pressable>
    : <View style={pad}>{face(false)}</View>
}

type BtnProps = { title: string; onPress?: () => void; kind?: 'primary' | 'dark' | 'soft' | 'ghost'; loading?: boolean; disabled?: boolean; icon?: keyof typeof Ionicons.glyphMap; style?: ViewStyle }
export function Btn({ title, onPress, kind = 'primary', loading, disabled, icon, style }: BtnProps) {
  const off = disabled || loading
  const bg = kind === 'primary' ? C.green : kind === 'dark' ? C.ink : kind === 'soft' ? C.bg : 'transparent'
  const fg = kind === 'primary' || kind === 'dark' ? '#FFFFFF' : C.ink
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        { minHeight: 52, paddingHorizontal: S.xl, borderRadius: R.pill, flexDirection: 'row', gap: S.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: bg, opacity: off ? 0.5 : 1, transform: [{ translateY: pressed ? 2 : 0 }] },
        kind !== 'ghost' && { borderWidth: BORDER, borderColor: C.ink },
        style,
      ]}>
      {loading ? <ActivityIndicator color={fg} /> : null}
      <T bold color={fg} style={kind === 'ghost' ? { textDecorationLine: 'underline' } : undefined}>{title}</T>
      {!loading && icon ? <Ionicons name={icon} size={20} color={fg} /> : null}
    </Pressable>
  )
}

export function Field({ label, error, ...rest }: TextInputProps & { label: string; error?: string }) {
  return (
    <View style={{ gap: S.xs }}>
      <T bold>{label}</T>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={C.ink60}
        {...rest}
        style={[{ minHeight: 56, borderRadius: R.md, borderWidth: BORDER, borderColor: error ? C.red : C.ink, backgroundColor: C.bg, paddingHorizontal: S.lg, paddingVertical: S.md, fontFamily: FONT.body, fontSize: F.b, color: C.ink }, rest.style]}
      />
      {!!error && <T size="s" bold color={C.red}>{error}</T>}
    </View>
  )
}

/** Top of a tab screen: the screen's name in the headline face. */
export function TopBar({ title, children }: { title: string; children?: ReactNode }) {
  const top = useSafeAreaInsets().top
  return (
    <View style={{ backgroundColor: C.bg, paddingTop: top + S.md, paddingHorizontal: S.lg, paddingBottom: S.md, gap: S.md }}>
      <T size="h" accessibilityRole="header">{title}</T>
      {children}
    </View>
  )
}
/** Room to leave under a tab screen's content so the floating tab bar never covers it. */
export const useTabPad = () => TAB_BAR + useSafeAreaInsets().bottom + S.lg

/** Lime "−22%" sticker, tilted a little like on the website. */
export const Sticker = ({ text, tilt = true }: { text: string; tilt?: boolean }) => (
  <View style={{ backgroundColor: C.lime, borderWidth: BORDER, borderColor: C.ink, borderRadius: R.pill, paddingHorizontal: S.md, paddingVertical: 2, transform: tilt ? [{ rotate: '-4deg' }] : [] }}>
    <T size="s" bold>{text}</T>
  </View>
)

/** Product tile, as on the website: photo in a pale bordered well with the round add button, name and price beneath. */
export function ProductCard({ product, index = 0 }: { product: Product; index?: number }) {
  const { add } = useShop()
  const [busy, setBusy] = useState(false)
  const v = product.variants?.[0]
  const { now, was } = priceOf(v)
  const off = was > now ? Math.round(((was - now) / was) * 100) : 0
  const open = () => router.push({ pathname: '/product/[handle]', params: { handle: product.handle } })
  const restricted = product.metadata?.kc_restricted === true || product.metadata?.kc_restricted === 'true'
  // one variant and in stock: the + adds it straight away; otherwise the product page opens to choose
  const quickAdd = async () => {
    if (!v || (product.variants?.length ?? 0) > 1 || !inStock(v) || restricted) return open()
    setBusy(true)
    try { await add(v.id) } catch { open() } finally { setBusy(false) }
  }
  return (
    <View style={{ flex: 1, gap: S.sm }}>
      <Block onPress={open} label={`${product.title}, ${taka(now)}`} color={TINTS[index % TINTS.length]}>
        <View style={{ mixBlendMode: 'multiply' }}>
          <Image source={product.thumbnail} contentFit="contain" transition={150} style={{ width: '100%', aspectRatio: 1 }} />
        </View>
        {off > 0 && <View style={{ position: 'absolute', left: S.sm, top: S.sm }}><Sticker text={`−${off}%`} /></View>}
        <Pressable accessibilityRole="button" accessibilityLabel={`Add ${product.title} to bag`} hitSlop={8} disabled={busy} onPress={quickAdd}
          style={({ pressed }) => ({ position: 'absolute', right: S.sm, bottom: S.sm, width: 44, height: 44, borderRadius: 22, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.92 : 1 }] })}>
          {busy ? <ActivityIndicator color="#FFFFFF" /> : <Ionicons name="add" size={24} color="#FFFFFF" />}
        </Pressable>
      </Block>
      <Pressable onPress={open} accessible={false} style={{ gap: S.xs, alignItems: 'center', paddingHorizontal: S.xs }}>
        <T numberOfLines={2} style={{ textAlign: 'center', minHeight: 52 }}>{product.title}</T>
        {inStock(v) ? (
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: S.sm }}>
            <T size="t" bold style={{ fontVariant: ['tabular-nums'] }}>{taka(now)}</T>
            {was > now && <T dim style={{ textDecorationLine: 'line-through', fontVariant: ['tabular-nums'] }}>{taka(was)}</T>}
          </View>
        ) : <T bold dim>Out of stock</T>}
      </Pressable>
    </View>
  )
}

export const Skeleton = ({ height = 16, width = '100%', radius = R.sm }: { height?: number; width?: number | `${number}%`; radius?: number }) => (
  <View style={{ height, width, borderRadius: radius, backgroundColor: C.paper }} />
)
export const GridSkeleton = () => (
  <View accessibilityLabel="Loading" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.md, padding: S.lg }}>
    {[0, 1, 2, 3].map((i) => (
      <View key={i} style={{ width: '47.5%', gap: S.sm, alignItems: 'center' }}>
        <Skeleton height={160} radius={R.lg} />
        <Skeleton width="80%" />
        <Skeleton width="40%" />
      </View>
    ))}
  </View>
)

/** Empty and error states: say what happened and offer the next step. */
export function Notice({ icon, title, body, children }: { icon: keyof typeof Ionicons.glyphMap; title: string; body?: string; children?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', gap: S.md, paddingHorizontal: S.xxl, paddingVertical: S.xxxl }}>
      <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: C.lime, borderWidth: BORDER, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={36} color={C.ink} />
      </View>
      <T size="h" style={{ textAlign: 'center' }}>{title}</T>
      {!!body && <T dim style={{ textAlign: 'center' }}>{body}</T>}
      {children}
    </View>
  )
}

/** Runs an async loader. `key` says when its inputs changed; `reload` runs it again. The last result stays visible while the next one loads. */
export function useLoad<D>(fn: () => Promise<D>, key = '') {
  const [tick, setTick] = useState(0)
  const id = `${key}:${tick}`
  const [res, setRes] = useState<{ id: string; data?: D; error?: string }>({ id: '' })
  useEffect(() => {
    let live = true
    fn().then((data) => live && setRes({ id, data }), (e) => live && setRes((r) => ({ id, data: r.data, error: e.message })))
    return () => { live = false }
    // fn is a new function on every render; id carries what it depends on
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])
  const loading = res.id !== id
  return { data: res.data, error: loading ? undefined : res.error, loading, reload: () => setTick((t) => t + 1) }
}

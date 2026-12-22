import type { ReactNode } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import Svg, { Circle, G, Path, Polygon, Rect } from 'react-native-svg'
import { C } from '@/lib/theme'

/** The app's own drawings. All of them are decoration: a screen reader skips them. */
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, pointerEvents: 'none' as const }

/** A pale circle behind something, as on the website's banners. */
export const Disc = ({ size, color, style }: { size: number; color: string; style?: StyleProp<ViewStyle> }) => <View {...hidden} style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: color }, style]} />

/** How much of a pack is left (0 to 1), as a ring around the days. */
export function Ring({ part, color, size = 66, children }: { part: number; color: string; size?: number; children?: ReactNode }) {
  const r = size / 2 - 5, l = 2 * Math.PI * r
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg {...hidden} width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={C.line} strokeWidth={7} />
        <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={7} strokeLinecap="round" strokeDasharray={`${l * Math.max(0.02, Math.min(1, part))} ${l}`} />
      </Svg>
      {children}
    </View>
  )
}

const POINTS = Array.from({ length: 32 }, (_, i) => { const r = i % 2 ? 82 : 96, t = (Math.PI * i) / 16; return `${(100 + r * Math.cos(t)).toFixed(1)},${(100 + r * Math.sin(t)).toFixed(1)}` }).join(' ')
/** The seal: a star-edged badge with something on it. */
export const Seal = ({ size, color, children, style }: { size: number; color: string; children?: ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
    <Svg {...hidden} width={size} height={size} viewBox="0 0 200 200" style={{ position: 'absolute' }}><Polygon points={POINTS} fill={color} stroke={color} strokeWidth={8} strokeLinejoin="round" /></Svg>
    {children}
  </View>
)

export const Parcel = ({ width }: { width: number }) => (
  <Svg {...hidden} width={width} height={width * 0.85} viewBox="0 0 200 170">
    <Path d="M100 14 190 50v78l-90 36-90-36V50z" fill="#EFC98A" /><Path d="M100 86v78l90-36V50z" fill="#D9AC63" /><Path d="M100 86 10 50l90-36 90 36z" fill="#F7DDAF" />
    <Path d="M55 32l90 36v30l-22 9V77L33 41z" fill={C.green} /><Path d="M145 68v30l-22 9V77z" fill="#006E33" />
    <Path d="M28 98l34 14v18l-34-14z" fill="#FFFFFF" /><Path d="M33 106l22 9M33 113l15 6" stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
  </Svg>
)

/** A green front door on a white arch: the parcel arrives here. */
export const Door = ({ width }: { width: number }) => (
  <Svg {...hidden} width={width} height={width * 1.46} viewBox="72 28 246 362">
    <Path d="M108 372V120a87 87 0 0 1 174 0v252z" fill="#FFFFFF" /><Path d="M124 372V122a71 71 0 0 1 142 0v250z" fill={C.green} />
    <Path d="M144 178v-54a51 51 0 0 1 102 0v54z" fill="#CDEBD9" /><Path d="M195 74v104M144 128h102" stroke={C.green} strokeWidth={7} />
    <Rect x={144} y={200} width={102} height={150} rx={10} fill="#006E33" /><Circle cx={249} cy={232} r={8} fill={C.lime} /><Rect x={72} y={368} width={246} height={20} rx={10} fill={C.ink} />
  </Svg>
)

export const BagArt = ({ width }: { width: number }) => (
  <Svg {...hidden} width={width} height={width * 1.06} viewBox="0 0 160 170">
    <Path d="M18 52h124l12 104a10 10 0 0 1-10 11H16a10 10 0 0 1-10-11z" fill={C.green} /><Path d="M18 52h124l3 24H15z" fill="#006E33" />
    <Path d="M50 74V44a30 30 0 0 1 60 0v30" fill="none" stroke={C.ink} strokeWidth={9} strokeLinecap="round" />
    <Path d="M80 146c-26-4-32-24-28-40 20-2 30 8 28 24 2-12 12-20 28-18 0 20-10 32-28 34z" fill={C.lime} />
  </Svg>
)

/** Leaves in a brick pattern, for the top of You and Help. Fills its parent. */
export const Leaves = ({ color, width, height }: { color: string; width: number; height: number }) => (
  <Svg {...hidden} width={width} height={height} style={{ position: 'absolute', left: 0, top: 0 }}>
    {Array.from({ length: Math.ceil(height / 52) + 1 }, (_, j) => Array.from({ length: Math.ceil(width / 52) + 2 }, (_, i) => (
      <G key={`${i}-${j}`} transform={`translate(${i * 52 + (j % 2 ? 26 : 0) - 20} ${j * 52 - 10}) rotate(${(i + j) % 2 ? 0 : 90} 17 17)`}><Path d="M0 34C0 12 14 0 34 0c0 22-12 34-34 34z" fill={color} /></G>
    )))}
  </Svg>
)

const BITS = [[8, 24, 0, 20], [18, 60, 1, 0], [30, 10, 2, 60], [44, 34, 3, 30], [58, 8, 0, 70], [70, 26, 4, 15], [84, 12, 1, 0], [93, 44, 2, 50], [6, 112, 3, 0], [14, 160, 0, 40], [22, 130, 4, 75], [80, 118, 1, 0], [88, 150, 0, 25], [95, 104, 3, 0], [74, 176, 2, 65], [10, 206, 2, 10], [90, 200, 4, 45], [26, 196, 1, 0], [68, 60, 3, 0], [36, 74, 4, 20]] as const
const KIND = [[10, 22, 4, C.green], [13, 13, 7, '#FFFFFF'], [9, 20, 4, C.deep], [12, 12, 6, '#F39AB6'], [10, 24, 4, '#FFFFFF']] as const
/** Paper confetti, thrown once and lying still. */
export const Confetti = () => (
  <View {...hidden} style={{ position: 'absolute', left: 0, right: 0, top: 24, height: 240 }}>
    {BITS.map(([x, y, k, turn], i) => { const [width, height, borderRadius, backgroundColor] = KIND[k]; return <View key={i} style={{ position: 'absolute', left: `${x}%`, top: y, width, height, borderRadius, backgroundColor, transform: [{ rotate: `${turn}deg` }] }} /> })}
  </View>
)

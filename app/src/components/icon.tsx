import Svg, { Path } from 'react-native-svg'
import { GLYPHS, type Glyph } from '@/components/glyphs'
import { C } from '@/lib/theme'

/** One icon of the app's set (Phosphor, as on the website). Decoration only: name the button, not the icon. */
export const Icon = ({ name, size = 22, color = C.ink }: { name: Glyph; size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 256 256" accessible={false}><Path d={GLYPHS[name]} fill={color} /></Svg>
)
export type { Glyph }

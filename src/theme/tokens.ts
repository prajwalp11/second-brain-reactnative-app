/**
 * Design tokens: the single source of truth. Screens import from here and never hardcode colours,
 * font sizes, spacing or radii.
 *
 * GUIDE values are copied verbatim from the approved design pack (second-brain-kiro-starter
 * src/theme/tokens.ts) and must not be tweaked, brightened or substituted. EXTENSION values cover
 * things the guide does not define (destructive actions, status, scrims); each is derived from the
 * guide palette and kept quiet so it never reads as a second accent.
 */
import { Easing } from 'react-native-reanimated';

export const colors = {
  // GUIDE
  bgTop: '#0C0F22',
  bgMid: '#171540',
  bgBottom: '#0E1E36',
  text: '#F2F2FA',
  textSecondary: '#B4B7D2',
  textMuted: '#8F93B8',
  /** Pastel. Small touches only: icons, ring strokes, selected borders, one nudge dot. Never a big fill. */
  accent: '#9BB0FF',
  onAccent: '#0C0F22',
  primaryButtonBg: '#F2F2FA',
  primaryButtonText: '#0C0F22',
  glassFill: 'rgba(255,255,255,0.07)',
  glassFillStrong: 'rgba(255,255,255,0.10)',
  glassBorder: 'rgba(255,255,255,0.14)',
  glassTopEdge: 'rgba(255,255,255,0.28)',
  glassSelected: 'rgba(155,176,255,0.22)',
  hairline: 'rgba(255,255,255,0.12)',


  // EXTENSION: overlays. Tab bar keeps labels legible over scrolling content without real blur.
  scrim: 'rgba(12,15,34,0.78)',
  tabBarFill: 'rgba(16,18,46,0.86)',

  // EXTENSION: status. Desaturated so they sit inside the calm palette; use for text/borders, not fills.
  success: '#8FD9C4',
  warning: '#E9C99A',
  danger: '#F2A7B0',
  dangerFill: 'rgba(242,167,176,0.12)',
  dangerBorder: 'rgba(242,167,176,0.32)',
} as const;

/**
 * GUIDE aurora glows. Solid colour + separate opacity because react-native-svg gradient stops
 * replace a colour's alpha with `stopOpacity`; an rgba stop colour would render fully opaque.
 */
export const glow = {
  indigo: { color: '#788CFF', opacity: 0.38 },
  teal: { color: '#46C8BE', opacity: 0.22 },
} as const;

export const fonts = {
  regular: 'Sora_400Regular',
  medium: 'Sora_500Medium',
  semibold: 'Sora_600SemiBold',
} as const;

export const type = {
  // GUIDE
  display: { fontFamily: fonts.medium, fontSize: 28, lineHeight: 34 },
  title: { fontFamily: fonts.medium, fontSize: 24, lineHeight: 30 },
  row: { fontFamily: fonts.regular, fontSize: 17, lineHeight: 24 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 23 },
  button: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 20 },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  // EXTENSION: weights/sizes needed between the guide steps.
  heading: { fontFamily: fonts.medium, fontSize: 19, lineHeight: 25 },
  rowMedium: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 24 },
  bodyMedium: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 21 },
  captionMedium: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  micro: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 14 },
  metric: { fontFamily: fonts.medium, fontSize: 34, lineHeight: 40 },
} as const;

export const space = {
  // GUIDE scale 4, 8, 12, 16, 20, 24, 28, 40; gutter 28.
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 28,
  huge: 40,
  gutter: 28,
} as const;

export const radii = {
  // GUIDE
  button: 28,
  tabBar: 32,
  panel: 24,
  chip: 24,
  input: 18,
  // EXTENSION
  tile: 20,
  round: 999,
} as const;

export const touch = {
  min: 44,
} as const;

export const motion = {
  // GUIDE: rise 14px + fade, 800ms, ease (.2,.7,.2,1), stagger 120ms.
  riseDistance: 14,
  riseDuration: 800,
  stagger: 120,
  ease: Easing.bezier(0.2, 0.7, 0.2, 1),
  // GUIDE: press scale .97 with spring.
  pressScale: 0.97,
  spring: { damping: 18, stiffness: 260, mass: 0.6 },
} as const;

export const icon = {
  // GUIDE: Lucide stroke 1.6, 22 in tabs, 24 in rows.
  stroke: 1.6,
  tab: 22,
  row: 24,
  small: 18,
} as const;

export const layout = {
  /** Space reserved at the bottom of tab screens so content clears the floating tab bar. */
  tabBarClearance: 112,
  /** Rendered height of the floating tab bar itself (52pt items + 8pt padding top and bottom). EXTENSION. */
  tabBarHeight: 68,
} as const;

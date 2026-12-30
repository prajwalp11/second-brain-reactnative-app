import { memo } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { colors, glow } from '@/theme/tokens';

/**
 * The calm-glass backdrop, drawn exactly as the design guide specifies: a slightly diagonal
 * three-stop gradient with an indigo glow top-left and a teal glow right. React Native has no CSS
 * radial-gradient, so the glows are SVG radial gradients in screen pixels (true circles, not
 * stretched ellipses), each sized from its farthest corner.
 *
 * Mounted ONCE at the app root behind the navigator, so it never re-renders on navigation and never
 * moves during screen transitions. Screens and navigators must be transparent.
 */
function AuroraBackgroundImpl() {
  const { width: w, height: h } = useWindowDimensions();
  const far = (cx: number, cy: number) => Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy));
  const g1 = { cx: 0.15 * w, cy: 0.08 * h };
  const g2 = { cx: 0.9 * w, cy: 0.38 * h };

  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id="auroraBase" x1="0.4" y1="0" x2="0.6" y2="1">
          <Stop offset="0" stopColor={colors.bgTop} />
          <Stop offset="0.7" stopColor={colors.bgMid} />
          <Stop offset="1" stopColor={colors.bgBottom} />
        </LinearGradient>
        <RadialGradient id="auroraIndigo" gradientUnits="userSpaceOnUse" cx={g1.cx} cy={g1.cy} r={0.45 * far(g1.cx, g1.cy)}>
          <Stop offset="0" stopColor={glow.indigo.color} stopOpacity={glow.indigo.opacity} />
          <Stop offset="1" stopColor={glow.indigo.color} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="auroraTeal" gradientUnits="userSpaceOnUse" cx={g2.cx} cy={g2.cy} r={0.4 * far(g2.cx, g2.cy)}>
          <Stop offset="0" stopColor={glow.teal.color} stopOpacity={glow.teal.opacity} />
          <Stop offset="1" stopColor={glow.teal.color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={w} height={h} fill="url(#auroraBase)" />
      <Rect width={w} height={h} fill="url(#auroraIndigo)" />
      <Rect width={w} height={h} fill="url(#auroraTeal)" />
    </Svg>
  );
}

/** Memoized: re-renders only when the window size changes (rotation, split screen). */
export const AuroraBackground = memo(AuroraBackgroundImpl);

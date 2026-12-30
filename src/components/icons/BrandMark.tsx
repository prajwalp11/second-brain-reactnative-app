import { useId } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, Mask, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { colors, glow as glowTokens } from '@/theme/tokens';
import { BRAIN } from './brainMark';

/** The app mark: a brain seen from above, one hemisphere solid and one drawn in line. */
export function BrandMark({ size = 72, glow = false }: { size?: number; glow?: boolean }) {
  const halo = size * 2.4;
  // Unique ids so two marks on screen never share a mask or gradient.
  const id = useId().replace(/:/g, '');
  return (
    <View style={{ width: size, height: size }}>
      {glow ? (
        <Svg
          width={halo}
          height={halo}
          style={{ position: 'absolute', left: (size - halo) / 2, top: (size - halo) / 2 }}
          pointerEvents="none"
        >
          <Defs>
            <RadialGradient id={`${id}g`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={glowTokens.indigo.color} stopOpacity={glowTokens.indigo.opacity} />
              <Stop offset="1" stopColor={glowTokens.indigo.color} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={halo / 2} cy={halo / 2} r={halo / 2} fill={`url(#${id}g)`} />
        </Svg>
      ) : null}
      <Svg width={size} height={size} viewBox="8 8 48 48">
        <Defs>
          <Mask id={`${id}m`} maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
            <Rect x="0" y="0" width="64" height="64" fill="black" />
            <Path d={BRAIN.left} fill="white" />
            <Path d={BRAIN.leftFolds} fill="none" stroke="black" strokeWidth={1.6} strokeLinecap="round" />
          </Mask>
        </Defs>
        <Rect x="0" y="0" width="64" height="64" fill={colors.text} mask={`url(#${id}m)`} />
        <Path d={BRAIN.right} fill="none" stroke={colors.text} strokeWidth={1.4} strokeLinejoin="round" />
        <Path d={BRAIN.rightFolds} fill="none" stroke={colors.text} strokeWidth={1.4} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

// Google's brand colours are fixed by its sign-in branding guidelines, so they live here, not in the theme.
const GOOGLE = { red: '#EA4335', blue: '#4285F4', yellow: '#FBBC05', green: '#34A853' } as const;

/** Official multi-colour Google "G" for the Google sign-in button. */
export function GoogleMark({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path fill={GOOGLE.red} d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill={GOOGLE.blue} d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill={GOOGLE.yellow} d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill={GOOGLE.green} d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  );
}

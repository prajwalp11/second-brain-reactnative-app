import { memo, ReactNode } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors, radii, space } from '@/theme/tokens';

interface GlassPanelProps {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Inner padding. Defaults to the standard panel padding. */
  padded?: boolean;
  /** Slightly stronger fill for the one hero panel on a screen. */
  strong?: boolean;
  radius?: number;
}

/**
 * Plain translucent glass: tinted fill + hairline border + a brighter top edge. No blur, so it
 * renders identically and cheaply on iOS and Android. Use sparingly: not every group is a panel.
 */
function GlassPanelImpl({ children, style, padded = true, strong = false, radius = radii.panel }: GlassPanelProps) {
  return (
    <View style={[styles.panel, strong && styles.strong, padded && styles.padded, { borderRadius: radius }, style]}>
      {children}
    </View>
  );
}

export const GlassPanel = memo(GlassPanelImpl);

const styles = StyleSheet.create({
  panel: {
    backgroundColor: colors.glassFill,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderTopColor: colors.glassTopEdge,
  },
  strong: {
    backgroundColor: colors.glassFillStrong,
  },
  padded: {
    padding: space.xl,
  },
});

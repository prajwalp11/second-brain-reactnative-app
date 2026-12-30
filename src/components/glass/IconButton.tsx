import { StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { LucideIcon } from 'lucide-react-native';
import { PressScale } from '@/components/motion/PressScale';
import { colors, icon, radii, touch } from '@/theme/tokens';

interface IconButtonProps {
  icon: LucideIcon;
  onPress: () => void;
  accessibilityLabel: string;
  /** Render without the glass circle (for icons inside rows). */
  bare?: boolean;
  color?: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
}

/** Circular glass icon button with a 44pt touch target. */
export function IconButton({
  icon: Glyph,
  onPress,
  accessibilityLabel,
  bare = false,
  color = colors.text,
  size = icon.row - 2,
  style,
  disabled,
}: IconButtonProps) {
  return (
    <PressScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}
      style={[styles.base, !bare && styles.glass, disabled && styles.disabled, style]}
    >
      <Glyph size={size} color={color} strokeWidth={icon.stroke} />
    </PressScale>
  );
}

const styles = StyleSheet.create({
  base: {
    width: touch.min,
    height: touch.min,
    borderRadius: radii.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glass: {
    backgroundColor: colors.glassFill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassBorder,
  },
  disabled: {
    opacity: 0.4,
  },
});

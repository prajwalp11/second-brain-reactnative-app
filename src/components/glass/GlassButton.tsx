import { memo, ReactNode } from 'react';
import { ActivityIndicator, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { PressScale } from '@/components/motion/PressScale';
import { colors, radii, space, touch, type } from '@/theme/tokens';

type Variant = 'primary' | 'glass' | 'text' | 'danger';

interface GlassButtonProps {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  loading?: boolean;
  disabled?: boolean;
  /** Optional leading icon element. */
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Compact height for inline actions. */
  compact?: boolean;
}

/**
 * Buttons say what happens ("Save session", "Get started").
 * primary = off-white pill with dark text (the one main action per screen), glass = translucent,
 * text = quiet link, danger = destructive.
 */
function GlassButtonImpl({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon,
  style,
  compact = false,
}: GlassButtonProps) {
  const isDisabled = disabled || loading;
  const v = VARIANTS[variant];

  return (
    <PressScale
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={[styles.base, compact && styles.compact, v.style, isDisabled && styles.disabled, style]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <View style={styles.row}>
          {icon}
          <Text style={[type.button, { color: v.fg }]} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </PressScale>
  );
}

export const GlassButton = memo(GlassButtonImpl);

const styles = StyleSheet.create({
  base: {
    minHeight: 54,
    borderRadius: radii.button,
    paddingHorizontal: space.xxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: {
    minHeight: touch.min,
    paddingHorizontal: space.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  disabled: {
    opacity: 0.45,
  },
  primary: {
    backgroundColor: colors.primaryButtonBg,
  },
  glass: {
    backgroundColor: colors.glassFill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassBorder,
    borderTopColor: colors.glassTopEdge,
  },
  text: {
    backgroundColor: 'transparent',
  },
  danger: {
    backgroundColor: colors.dangerFill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.dangerBorder,
  },
});

const VARIANTS: Record<Variant, { style: ViewStyle; fg: string }> = {
  primary: { style: styles.primary, fg: colors.primaryButtonText },
  glass: { style: styles.glass, fg: colors.text },
  text: { style: styles.text, fg: colors.textSecondary },
  danger: { style: styles.danger, fg: colors.danger },
};

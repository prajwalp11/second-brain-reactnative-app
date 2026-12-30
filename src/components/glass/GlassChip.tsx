import { ReactNode } from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Check } from 'lucide-react-native';
import { PressScale } from '@/components/motion/PressScale';
import { colors, icon, radii, space, touch, type } from '@/theme/tokens';

interface GlassChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** Leading icon element (e.g. a domain icon). */
  leading?: ReactNode;
  /** Show a check mark when selected. On by default. */
  showCheck?: boolean;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
}

/**
 * Selectable pill. Sizes to its content (no fixed width), so labels never clip on narrow screens.
 * Selected: accent border, tinted fill, check.
 */
export function GlassChip({ label, selected = false, onPress, leading, showCheck = true, style, disabled }: GlassChipProps) {
  return (
    <PressScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected, disabled }}
      style={[styles.chip, selected && styles.selected, style]}
    >
      <View style={styles.row}>
        {leading}
        <Text style={[styles.label, selected && styles.labelSelected]}>{label}</Text>
        {selected && showCheck ? (
          <Check size={icon.small - 2} color={colors.accent} strokeWidth={icon.stroke + 0.4} />
        ) : null}
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: touch.min,
    paddingHorizontal: space.lg,
    borderRadius: radii.chip,
    backgroundColor: colors.glassFill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassBorder,
    justifyContent: 'center',
  },
  selected: {
    backgroundColor: colors.glassSelected,
    borderColor: colors.accent,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  label: {
    ...type.bodyMedium,
    color: colors.textSecondary,
  },
  labelSelected: {
    color: colors.text,
  },
});

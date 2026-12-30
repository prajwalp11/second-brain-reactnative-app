import { StyleSheet, View } from 'react-native';
import { AppText } from './AppText';
import { colors, radii, space } from '@/theme/tokens';

/** Hairline with a centred caption, e.g. "or" between sign-in options. */
export function TextDivider({ label }: { label: string }) {
  return (
    <View style={styles.dividerRow}>
      <View style={styles.line} />
      <AppText variant="caption" tone="muted">
        {label}
      </AppText>
      <View style={styles.line} />
    </View>
  );
}

/** Segmented progress for multi-step flows ("step 1 of 3"). */
export function StepProgress({ step, total }: { step: number; total: number }) {
  return (
    <View
      style={styles.progressRow}
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${step} of ${total}`}
      accessibilityValue={{ min: 1, max: total, now: step }}
    >
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[styles.segment, i < step && styles.segmentDone]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  line: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.hairline,
  },
  progressRow: {
    flexDirection: 'row',
    gap: space.sm,
  },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: radii.round,
    backgroundColor: colors.glassFill,
  },
  segmentDone: {
    backgroundColor: colors.accent,
  },
});

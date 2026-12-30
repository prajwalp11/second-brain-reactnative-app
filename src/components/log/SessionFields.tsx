import { memo } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { AppText, GlassInput, GlassPanel } from '@/components/glass';
import { FeelIcon } from '@/components/icons';
import { PressScale } from '@/components/motion';
import { FeelLabel, MetricDefinitionResponse } from '@/types/session';
import { colors, icon, radii, space } from '@/theme/tokens';

export const FEEL_OPTIONS: { label: string; value: FeelLabel }[] = [
  { label: 'Strong', value: 'STRONG' },
  { label: 'Okay', value: 'OKAY' },
  { label: 'Tired', value: 'TIRED' },
  { label: 'Rough', value: 'ROUGH' },
];

interface MetricFieldsProps {
  metrics: MetricDefinitionResponse[];
  values: Record<string, string>;
  loading: boolean;
  onChange: (metric: MetricDefinitionResponse, text: string) => void;
}

/** One numeric input per metric, in a single glass list. Presentational only. */
export function MetricFields({ metrics, values, loading, onChange }: MetricFieldsProps) {
  return (
    <View style={styles.field}>
      <AppText variant="captionMedium" tone="secondary">
        Numbers
      </AppText>
      {loading ? (
        <ActivityIndicator size="small" color={colors.accent} style={styles.loading} />
      ) : metrics.length === 0 ? (
        <AppText tone="muted">This area has no metrics yet.</AppText>
      ) : (
        <GlassPanel padded={false}>
          {metrics.map((metric, i) => (
            <View key={metric.id} style={[styles.row, i > 0 && styles.divider]}>
              <View style={styles.flex}>
                <AppText variant="row" numberOfLines={2}>
                  {metric.label}
                </AppText>
                <AppText variant="caption" tone="muted">
                  {`${metric.unit ?? ''}${metric.maxValue != null ? `${metric.unit ? ', ' : ''}max ${metric.maxValue}` : ''}`}
                </AppText>
              </View>
              <GlassInput
                placeholder="0"
                value={values[metric.metricKey] || ''}
                onChangeText={(text) => onChange(metric, text)}
                keyboardType="decimal-pad"
                containerStyle={styles.input}
                style={styles.inputText}
                accessibilityLabel={metric.label}
              />
            </View>
          ))}
        </GlassPanel>
      )}
    </View>
  );
}

interface FeelPickerProps {
  value: FeelLabel | null;
  onChange: (feel: FeelLabel) => void;
}

/** Four options in a 2x2 grid, so labels never squeeze on narrow phones. */
export const FeelPicker = memo(function FeelPicker({ value, onChange }: FeelPickerProps) {
  return (
    <View style={styles.field}>
      <AppText variant="captionMedium" tone="secondary">
        How did it feel?
      </AppText>
      <View style={styles.feelRow} accessibilityRole="radiogroup">
        {FEEL_OPTIONS.map((feel) => {
          const isSelected = value === feel.value;
          return (
            <PressScale
              key={feel.value}
              onPress={() => onChange(feel.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={feel.label}
              style={[styles.feel, isSelected && styles.feelSelected]}
            >
              <FeelIcon feel={feel.value} size={icon.small + 2} color={isSelected ? colors.accent : colors.textSecondary} />
              <AppText variant="bodyMedium" tone={isSelected ? 'primary' : 'secondary'} numberOfLines={1}>
                {feel.label}
              </AppText>
            </PressScale>
          );
        })}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  field: {
    gap: space.sm,
  },
  loading: {
    marginTop: space.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairline,
  },
  input: {
    width: 96,
  },
  inputText: {
    textAlign: 'right',
  },
  feelRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
  },
  feel: {
    flexGrow: 1,
    flexBasis: '45%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    minHeight: 52,
    paddingHorizontal: space.md,
    borderRadius: radii.tile,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: colors.glassFill,
  },
  feelSelected: {
    backgroundColor: colors.glassSelected,
    borderColor: colors.glassTopEdge,
  },
});

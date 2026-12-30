import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Screen } from './Screen';
import { AppText } from './AppText';
import { GlassButton } from './GlassButton';
import { colors, space } from '@/theme/tokens';

interface StateViewProps {
  loading?: boolean;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  opaque?: boolean;
}

/** Full-screen loading or error state, centred, with an optional single action. */
export function StateView({ loading = false, message, actionLabel, onAction, opaque }: StateViewProps) {
  return (
    <Screen opaque={opaque} style={styles.center}>
      {loading ? <ActivityIndicator size="large" color={colors.accent} /> : null}
      {message ? (
        <AppText tone="secondary" center style={styles.message}>
          {message}
        </AppText>
      ) : null}
      {actionLabel && onAction ? <GlassButton label={actionLabel} variant="glass" compact onPress={onAction} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.gutter,
    gap: space.lg,
  },
  message: {
    maxWidth: 280,
  },
});

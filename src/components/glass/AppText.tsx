import { StyleSheet, Text, TextProps } from 'react-native';
import { colors, type } from '@/theme/tokens';

export type TextVariant = keyof typeof type;
export type TextTone = 'primary' | 'secondary' | 'muted' | 'accent' | 'onAccent' | 'success' | 'warning' | 'danger';

const TONES: Record<TextTone, string> = {
  primary: colors.text,
  secondary: colors.textSecondary,
  muted: colors.textMuted,
  accent: colors.accent,
  onAccent: colors.onAccent,
  success: colors.success,
  warning: colors.warning,
  danger: colors.danger,
};

interface AppTextProps extends TextProps {
  variant?: TextVariant;
  tone?: TextTone;
  center?: boolean;
}

/** Text bound to the type scale and palette. Screens pick a variant and tone, never raw sizes or hex. */
export function AppText({ variant = 'body', tone = 'primary', center = false, style, ...rest }: AppTextProps) {
  return <Text style={[type[variant], { color: TONES[tone] }, center && styles.center, style]} {...rest} />;
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
});

import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MailCheck } from 'lucide-react-native';
import { verifyEmail, resendVerification } from '@/services/auth';
import { AppText, CodeInput, FormScreen, GlassButton, GlassPanel, StepProgress } from '@/components/glass';
import { Rise } from '@/components/motion';
import { colors, icon, radii, space, touch } from '@/theme/tokens';
import { friendlyError } from '@/services/errors';

export default function VerifyEmailScreen() {
  const router = useRouter();
  const { email } = useLocalSearchParams<{ email: string }>();
  const [code, setCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleVerify = async () => {
    if (code.trim().length !== 6) {
      Alert.alert('Code incomplete', 'Enter all 6 digits from the email.');
      return;
    }
    setIsLoading(true);
    try {
      await verifyEmail(email, code.trim());
      Alert.alert('Email verified', 'You can sign in now.', [
        { text: 'Sign in', onPress: () => router.replace('/(auth)/login') },
      ]);
    } catch (error: any) {
      Alert.alert('Could not verify', friendlyError('verify-email', error, 'That code is wrong or has expired. Request a new one.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    try {
      await resendVerification(email);
      Alert.alert('Code sent', 'Check your inbox for a new code.');
    } catch {
      Alert.alert('Could not send code', 'Wait a moment, then try again.');
    }
  };

  return (
    <FormScreen opaque>
      <Rise>
      <View style={styles.progress}>
        <StepProgress step={2} total={2} />
      </View>
      <View style={styles.header}>
        <GlassPanel padded={false} radius={radii.tile} style={styles.iconTile}>
          <MailCheck size={28} color={colors.accent} strokeWidth={icon.stroke} />
        </GlassPanel>
        <AppText variant="display" style={styles.title}>
          Check your email
        </AppText>
        <AppText tone="secondary">
          We sent a 6-digit code to <AppText tone="primary">{email}</AppText>
        </AppText>
      </View>

      <View style={styles.form}>
        <CodeInput value={code} onChangeText={setCode} autoFocus />
        <GlassButton label="Verify email" onPress={handleVerify} loading={isLoading} disabled={code.length !== 6} />
        <View style={styles.resendRow}>
          <AppText tone="secondary">Did not get it?</AppText>
          <GlassButton label="Send a new code" variant="text" compact onPress={handleResend} disabled={isLoading} />
        </View>
      </View>
      </Rise>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  // Same height as register's bar (it sits under a 44pt back button + spacing) so step 1 -> 2 doesn't jump.
  progress: {
    marginTop: touch.min + space.xxl,
  },
  header: {
    gap: space.sm,
    marginTop: space.xxxl,
    marginBottom: space.huge,
  },
  iconTile: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    marginTop: space.xl,
  },
  form: {
    gap: space.xxl,
  },
  resendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

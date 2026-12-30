import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronLeft, Mail } from 'lucide-react-native';
import { forgotPassword, resetPassword } from '@/services/auth';
import { AppText, CodeInput, FormScreen, GlassButton, GlassInput, IconButton } from '@/components/glass';
import { Rise } from '@/components/motion';
import { colors, icon, space } from '@/theme/tokens';
import { friendlyError } from '@/services/errors';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [step, setStep] = useState<'email' | 'reset'>('email');
  const [resent, setResent] = useState(false); // UI only: confirms a resend without a popup
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSendCode = async () => {
    if (!email.trim()) {
      Alert.alert('Email needed', 'Enter the email you signed up with.');
      return;
    }
    setIsLoading(true);
    try {
      const result = await forgotPassword(email.trim());
      if (result.status === 'RATE_LIMITED') {
        // Limit hit — tell the user, stay on the email step.
        Alert.alert('Too many requests', result.message);
      } else {
        // Generic on purpose: the server never says whether the email has an account.
        if (step === 'reset') setResent(true);
        setStep('reset');
      }
    } catch (error: any) {
      Alert.alert('Could not send code', friendlyError('forgot-password:send', error, 'Something went wrong. Try again in a moment.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = async () => {
    if (code.trim().length !== 6) {
      Alert.alert('Code incomplete', 'Enter all 6 digits from the email.');
      return;
    }
    if (newPassword.length < 8) {
      Alert.alert('Password too short', 'Use at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Passwords do not match', 'Type the same password in both fields.');
      return;
    }
    setIsLoading(true);
    try {
      await resetPassword(email.trim(), code.trim(), newPassword);
      Alert.alert('Password updated', 'Sign in with your new password.', [
        { text: 'Sign in', onPress: () => router.replace('/(auth)/login') },
      ]);
    } catch (error: any) {
      Alert.alert('Could not reset password', friendlyError('forgot-password:reset', error, 'That code is wrong or has expired. Request a new one.'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <FormScreen opaque>
      <Rise>
      <View style={styles.topBar}>
        <IconButton icon={ChevronLeft} accessibilityLabel="Back" onPress={() => router.back()} />
      </View>

      <View style={styles.header}>
        <AppText variant="display">Reset your password</AppText>
        <AppText tone="secondary">
          {step === 'email'
            ? 'Enter your email and we will send you a reset code.'
            : `If ${email.trim()} has an account, we sent it a 6-digit code. Enter it below and choose a new password.`}
        </AppText>
      </View>

      {step === 'email' ? (
        <View style={styles.form}>
          <GlassInput
            label="Email"
            leading={<Mail size={icon.small} color={colors.textSecondary} strokeWidth={icon.stroke} />}
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            autoCorrect={false}
          />
          <GlassButton label="Send code" onPress={handleSendCode} loading={isLoading} />
        </View>
      ) : (
        <View style={styles.form}>
          <View style={styles.codeBlock}>
            <AppText variant="captionMedium" tone="secondary">
              6-digit code
            </AppText>
            <CodeInput value={code} onChangeText={setCode} autoFocus />
          </View>
          <GlassInput
            label="New password"
            secure
            value={newPassword}
            onChangeText={setNewPassword}
            placeholder="At least 8 characters"
            autoComplete="new-password"
            textContentType="newPassword"
            autoCapitalize="none"
          />
          <GlassInput
            label="Confirm password"
            secure
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Type it again"
            autoComplete="new-password"
            textContentType="newPassword"
            autoCapitalize="none"
          />
          <GlassButton label="Update password" onPress={handleReset} loading={isLoading} />
          <GlassButton label="Send a new code" variant="text" compact onPress={handleSendCode} disabled={isLoading} />
          {resent ? (
            <AppText variant="caption" tone="muted" center>
              If the email has an account, a new code is on its way.
            </AppText>
          ) : null}

        </View>
      )}
      </Rise>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    marginBottom: space.xxl,
  },
  header: {
    gap: space.sm,
    marginBottom: space.xxxl,
  },
  form: {
    gap: space.lg,
  },
  codeBlock: {
    gap: space.sm,
  },
});

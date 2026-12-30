import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { registerUser } from '@/services/auth';
import { AppText, FormScreen, GlassButton, GlassInput, IconButton, StepProgress } from '@/components/glass';
import { Rise } from '@/components/motion';
import { space } from '@/theme/tokens';
import { errorStatus, friendlyError } from '@/services/errors';

export default function RegisterScreen() {
  const router = useRouter();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleRegister = async () => {
    if (!firstName || !lastName || !email || !password || !confirmPassword) {
      Alert.alert('Missing details', 'Fill in every field to create your account.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Passwords do not match', 'Type the same password in both fields.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Password too short', 'Use at least 6 characters.');
      return;
    }

    setIsLoading(true);
    try {
      await registerUser({ firstName, lastName, email, password });
      Alert.alert('Check your email', 'We sent a 6-digit code to verify your account.', [
        { text: 'OK', onPress: () => router.replace({ pathname: '/(auth)/verify-email', params: { email } }) },
      ]);
    } catch (error: any) {
      const status = errorStatus(error);
      Alert.alert(
        'Could not create account',
        friendlyError(
          'register',
          error,
          status === 400 || status === 409
            ? 'Check your details. If this email already has an account, sign in instead.'
            : 'Something went wrong. Try again in a moment.',
        ),
      );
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
        <StepProgress step={1} total={2} />
        <AppText variant="display" style={styles.title}>
          Create your account
        </AppText>
        <AppText tone="secondary">It takes a minute. We set up the rest.</AppText>
      </View>

      <View style={styles.form}>
        <View style={styles.nameRow}>
          <GlassInput
            label="First name"
            value={firstName}
            onChangeText={setFirstName}
            placeholder="Alex"
            autoCapitalize="words"
            autoComplete="given-name"
            textContentType="givenName"
            containerStyle={styles.flex}
          />
          <GlassInput
            label="Last name"
            value={lastName}
            onChangeText={setLastName}
            placeholder="Rivera"
            autoCapitalize="words"
            autoComplete="family-name"
            textContentType="familyName"
            containerStyle={styles.flex}
          />
        </View>
        <GlassInput
          label="Email"
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          autoCorrect={false}
        />
        <GlassInput
          label="Password"
          secure
          value={password}
          onChangeText={setPassword}
          placeholder="At least 6 characters"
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

        <GlassButton label="Continue" onPress={handleRegister} loading={isLoading} style={styles.cta} />
      </View>

      <View style={styles.footer}>
        <AppText tone="secondary">Have an account?</AppText>
        <GlassButton label="Sign in" variant="text" compact onPress={() => router.push('/(auth)/login')} />
      </View>
      </Rise>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  topBar: {
    marginBottom: space.xxl,
  },
  header: {
    gap: space.sm,
    marginBottom: space.xxxl,
  },
  title: {
    marginTop: space.lg,
  },
  form: {
    gap: space.lg,
  },
  nameRow: {
    flexDirection: 'row',
    gap: space.md,
  },
  cta: {
    marginTop: space.sm,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: space.xl,
  },
});

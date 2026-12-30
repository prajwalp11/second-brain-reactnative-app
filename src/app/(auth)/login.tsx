import { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Lock, Mail } from 'lucide-react-native';
import { loginUser, googleLogin } from '@/services/auth';
import { useGoogleAuth } from '@/hooks/useGoogleAuth';
import { useAuth } from '@/store/auth-context';
import { AppText, FormScreen, GlassButton, GlassInput, TextDivider } from '@/components/glass';
import { BrandMark, GoogleMark } from '@/components/icons';
import { Rise } from '@/components/motion';
import { colors, icon, space } from '@/theme/tokens';
import { friendlyError } from '@/services/errors';

export default function LoginScreen() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const { idToken, error: googleError, ready, signInWithGoogle, reset } = useGoogleAuth();

  // When Google returns an ID token, exchange it with our backend for app tokens.
  useEffect(() => {
    if (!idToken) return;
    (async () => {
      setGoogleLoading(true);
      try {
        const response = await googleLogin(idToken);
        await signIn(response.accessToken, response.refreshToken);
      } catch (error: any) {
        Alert.alert('Could not sign in', friendlyError('login:google', error, 'Google sign-in failed. Try again.'));
      } finally {
        setGoogleLoading(false);
        reset();
      }
    })();
  }, [idToken]);

  useEffect(() => {
    if (googleError) {
      Alert.alert('Google sign-in', googleError);
      reset();
    }
  }, [googleError]);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Missing details', 'Enter your email and password.');
      return;
    }

    setIsLoading(true);
    try {
      const response = await loginUser({ email, password });
      await signIn(response.accessToken, response.refreshToken);
    } catch (error: any) {
      // Unverified email → backend returns 403 EMAIL_NOT_VERIFIED + re-sends a code.
      const status = error.response?.status;
      const msg = error.response?.data?.message || error.response?.data?.error || '';
      if (status === 403 && msg === 'EMAIL_NOT_VERIFIED') {
        router.replace({ pathname: '/(auth)/verify-email', params: { email } });
        return;
      }
      Alert.alert(
        'Could not sign in',
        friendlyError(
          'login',
          error,
          status === 401 || status === 400 || status === 404
            ? 'Check your email and password, then try again.'
            : 'Something went wrong. Try again in a moment.',
        ),
      );
    } finally {
      setIsLoading(false);
    }
  };

  const fieldIcon = { size: icon.small, color: colors.textSecondary, strokeWidth: icon.stroke };

  return (
    <FormScreen centered>
      <Rise>
      <View style={styles.header}>
        <BrandMark size={56} glow />
        <AppText variant="display" style={styles.title}>
          Second Brain
        </AppText>
        <AppText tone="secondary">Your goals, planned and tracked for you.</AppText>
      </View>

      <View style={styles.form}>
        <GlassInput
          label="Email"
          leading={<Mail {...fieldIcon} />}
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="username"
          autoCorrect={false}
        />
        <GlassInput
          label="Password"
          leading={<Lock {...fieldIcon} />}
          secure
          value={password}
          onChangeText={setPassword}
          placeholder="Your password"
          autoComplete="password"
          textContentType="password"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <GlassButton
          label="Forgot password?"
          variant="text"
          compact
          onPress={() => router.push('/(auth)/forgot-password')}
          style={styles.forgot}
        />

        <GlassButton label="Sign in" onPress={handleLogin} loading={isLoading} />

        <TextDivider label="or" />

        <GlassButton
          label="Continue with Google"
          variant="glass"
          icon={<GoogleMark />}
          onPress={() => signInWithGoogle()}
          loading={googleLoading}
          disabled={!ready}
        />
      </View>

      <View style={styles.footer}>
        <AppText tone="secondary">New here?</AppText>
        <GlassButton label="Create an account" variant="text" compact onPress={() => router.push('/(auth)/register')} />
      </View>
      </Rise>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: space.sm,
    marginBottom: space.huge,
  },
  title: {
    marginTop: space.xl,
  },
  form: {
    gap: space.lg,
  },
  forgot: {
    alignSelf: 'flex-end',
    marginTop: -space.sm,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: space.xxl,
  },
});

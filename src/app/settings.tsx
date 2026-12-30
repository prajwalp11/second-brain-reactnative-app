import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, LogOut } from 'lucide-react-native';
import { getProfile, updateProfile, logout } from '@/services/user';
import { requestAccountDeletion, deleteAccount } from '@/services/auth';
import { useAuth } from '@/store/auth-context';
import { getPushPrefs, updatePushPrefs, PushPrefs } from '@/services/push';
import { UserResponse } from '@/types/user';
import { AppText, CodeInput, GlassButton, GlassInput, GlassPanel, GlassSwitch, IconButton, Screen, Sheet, scrollKeyboard } from '@/components/glass';
import { Rise } from '@/components/motion';
import { colors, icon, radii, space, touch } from '@/theme/tokens';
import { friendlyError, logApiError } from '@/services/errors';

const PREF_ROWS: { key: keyof PushPrefs; label: string }[] = [
  { key: 'taskDue', label: 'Task reminders' },
  { key: 'streakAtRisk', label: 'Streak at risk' },
  { key: 'weeklyInsight', label: 'Weekly insight' },
];

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { signOut } = useAuth();
  const [profile, setProfile] = useState<UserResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Edit state
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Account deletion (OTP + password)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteCode, setDeleteCode] = useState('');
  const [deletePassword, setDeletePassword] = useState('');

  // Notification toggles (optimistic; persisted via PUT /push/prefs). Default all on.
  const [pushPrefs, setPushPrefs] = useState<PushPrefs>({
    taskDue: true,
    streakAtRisk: true,
    weeklyInsight: true,
  });

  const togglePref = (key: keyof PushPrefs) => {
    const next = { ...pushPrefs, [key]: !pushPrefs[key] };
    setPushPrefs(next);
    updatePushPrefs(next).catch(() => {
      // Revert on failure so the UI reflects the real server state.
      setPushPrefs((prev) => ({ ...prev, [key]: !next[key] }));
      Alert.alert('Could not update', 'Please try again.');
    });
  };
  const [deleteSending, setDeleteSending] = useState(false);
  const [deleteConfirming, setDeleteConfirming] = useState(false);

  useEffect(() => {
    loadProfile();
    // Show the saved notification choices; on failure keep the all-on defaults (server treats unset as on).
    getPushPrefs()
      .then(setPushPrefs)
      .catch((error) => logApiError('settings:push-prefs', error));
  }, []);

  const loadProfile = async () => {
    try {
      const data = await getProfile();
      setProfile(data);
      setFirstName(data.firstName || '');
      setLastName(data.lastName || '');
    } catch (error) {
      console.log('Profile error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    // Password change requires both fields
    const wantsPassword = newPassword.trim().length > 0;
    if (wantsPassword) {
      if (currentPassword.trim().length === 0) {
        Alert.alert('Current password required', 'Enter your current password to set a new one.');
        return;
      }
      if (newPassword.trim().length < 8) {
        Alert.alert('Weak password', 'New password must be at least 8 characters.');
        return;
      }
    }

    setIsSaving(true);
    try {
      const updated = await updateProfile({
        firstName: firstName.trim() || undefined,
        lastName: lastName.trim() || undefined,
        currentPassword: wantsPassword ? currentPassword : undefined,
        newPassword: wantsPassword ? newPassword : undefined,
      });
      setProfile(updated);
      setCurrentPassword('');
      setNewPassword('');
      Alert.alert('Saved', 'Your profile has been updated.');
    } catch (error: any) {
      Alert.alert('Could not save', friendlyError('settings', error, 'Could not update your profile.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          try {
            await logout();
          } catch (error) {
            // Even if server logout fails, clear local token
          }
          await signOut();
        },
      },
    ]);
  };

  const startAccountDeletion = () => {
    Alert.alert(
      'Delete account?',
      'This permanently erases all your domains, logs, tasks and progress. This cannot be undone. We\'ll email you a code to confirm.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Continue',
          style: 'destructive',
          onPress: async () => {
            setDeleteSending(true);
            try {
              await requestAccountDeletion();
              setDeleteModalOpen(true);
            } catch (error: any) {
              Alert.alert('Could not start deletion', friendlyError('settings', error, 'Could not start account deletion. Try again later.'));
            } finally {
              setDeleteSending(false);
            }
          },
        },
      ],
    );
  };

  const confirmAccountDeletion = async () => {
    const isSso = profile?.ssoUser === true;
    if (deleteCode.trim().length === 0) {
      Alert.alert('Missing info', 'Enter the code from your email.');
      return;
    }
    if (!isSso && deletePassword.trim().length === 0) {
      Alert.alert('Missing info', 'Enter both the code from your email and your password.');
      return;
    }
    setDeleteConfirming(true);
    try {
      await deleteAccount(deleteCode.trim(), isSso ? undefined : deletePassword);
      setDeleteModalOpen(false);
      Alert.alert('Account deleted', 'Your account and data have been deleted.', [
        { text: 'OK', onPress: async () => { await signOut(); } },
      ]);
    } catch (error: any) {
      Alert.alert('Could not delete account', friendlyError('settings', error, 'Could not delete your account.'));
    } finally {
      setDeleteConfirming(false);
    }
  };


  return (
    <Screen opaque>
      <View style={[styles.header, { paddingTop: insets.top + space.sm }]}>
        <IconButton icon={ChevronLeft} accessibilityLabel="Back" onPress={() => router.back()} />
        <AppText variant="heading" center style={styles.headerTitle}>
          Settings
        </AppText>
        <View style={styles.headerSpacer} />
      </View>

      {isLoading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : (
        <KeyboardAvoidingView style={styles.flex} behavior={scrollKeyboard.avoidBehavior} enabled={scrollKeyboard.avoidEnabled}>
        <ScrollView
          {...scrollKeyboard.scrollProps}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.huge }]}
          showsVerticalScrollIndicator={false}
        >
          <Rise>
            {/* Account */}
            <GlassPanel style={styles.profile}>
              <View style={styles.avatar}>
                <AppText variant="title">{profile?.firstName?.charAt(0).toUpperCase() || '?'}</AppText>
              </View>
              <View style={styles.flex}>
                <AppText variant="rowMedium" numberOfLines={1}>
                  {profile?.firstName || 'You'}
                </AppText>
                <AppText variant="caption" tone="secondary" numberOfLines={1}>
                  {profile?.email || ''}
                </AppText>
              </View>
            </GlassPanel>

            {/* Notifications */}
            <View style={styles.section}>
              <AppText variant="heading">Notifications</AppText>
              <GlassPanel padded={false}>
                {PREF_ROWS.map((row, i) => (
                  <View key={row.key} style={[styles.prefRow, i > 0 && styles.divider]}>
                    <AppText variant="row" style={styles.prefLabel} numberOfLines={1}>
                      {row.label}
                    </AppText>
                    <GlassSwitch
                      value={pushPrefs[row.key]}
                      onValueChange={() => togglePref(row.key)}
                      accessibilityLabel={row.label}
                    />
                  </View>
                ))}
              </GlassPanel>
            </View>

            {/* Profile */}
            <View style={styles.section}>
              <AppText variant="heading">Your name</AppText>
              <GlassInput label="First name" value={firstName} onChangeText={setFirstName} placeholder="First name" autoComplete="given-name" />
              <GlassInput label="Last name" value={lastName} onChangeText={setLastName} placeholder="Last name" autoComplete="family-name" />
            </View>

            {/* Password */}
            <View style={styles.section}>
              <AppText variant="heading">Change password</AppText>
              <GlassInput
                label="Current password"
                value={currentPassword}
                onChangeText={setCurrentPassword}
                placeholder="Current password"
                secure
                autoComplete="current-password"
              />
              <GlassInput
                label="New password"
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="At least 8 characters"
                secure
                autoComplete="new-password"
              />
              <AppText variant="caption" tone="muted">
                Leave these blank to keep your current password.
              </AppText>
            </View>

            <GlassButton label="Save changes" onPress={handleSave} loading={isSaving} disabled={isSaving} style={styles.save} />

            <GlassButton
              label="Sign out"
              variant="glass"
              icon={<LogOut size={icon.small} color={colors.text} strokeWidth={icon.stroke} />}
              onPress={handleLogout}
              style={styles.signOut}
            />

            {/* Delete account — understated, below sign out */}
            <GlassButton
              label="Delete account"
              variant="text"
              compact
              onPress={startAccountDeletion}
              loading={deleteSending}
              disabled={deleteSending}
              style={styles.deleteLink}
            />
          </Rise>
        </ScrollView>
        </KeyboardAvoidingView>
      )}

      {/* Delete-account confirmation (OTP + password) */}
      <Sheet
        visible={deleteModalOpen}
        title="Confirm deletion"
        onClose={() => setDeleteModalOpen(false)}
        avoidKeyboard
        scroll={false}
      >
        <AppText tone="secondary">
          {profile?.ssoUser
            ? 'Enter the 6-digit code we emailed you. This deletes your account and all your data for good.'
            : 'Enter the 6-digit code we emailed you and your password. This deletes your account and all your data for good.'}
        </AppText>
        <CodeInput value={deleteCode} onChangeText={setDeleteCode} length={6} autoFocus />
        {!profile?.ssoUser && (
          <GlassInput
            value={deletePassword}
            onChangeText={setDeletePassword}
            placeholder="Your password"
            secure
            autoComplete="current-password"
          />
        )}
        <GlassButton
          label="Delete my account"
          variant="danger"
          onPress={confirmAccountDeletion}
          loading={deleteConfirming}
          disabled={deleteConfirming}
        />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
  },
  headerTitle: {
    flex: 1,
  },
  headerSpacer: {
    width: touch.min,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: space.gutter,
    paddingTop: space.lg,
  },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: radii.round,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.glassSelected,
  },
  section: {
    marginTop: space.xxl,
    gap: space.md,
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 56,
    paddingHorizontal: space.xl,
  },
  // Tight line box + no Android font padding so the label's centre lines up with the switch's.
  prefLabel: {
    flex: 1,
    lineHeight: 20,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairline,
  },
  save: {
    marginTop: space.xxl,
  },
  signOut: {
    marginTop: space.md,
  },
  deleteLink: {
    alignSelf: 'center',
    marginTop: space.lg,
  },
});

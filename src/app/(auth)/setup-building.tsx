import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Screen, StateView, StepProgress } from '@/components/glass';
import { Rise } from '@/components/motion';
import { BuildProgress, BuildRow } from '@/components/setup/BuildProgress';
import { useDomainBuilds } from '@/hooks/useDomainBuilds';
import { friendlyError } from '@/services/errors';
import { clearSetupProgress } from '@/services/setupProgress';
import { BUILD_FAILED, BUILDING } from '@/types/domain';
import { domainLabel } from '@/utils/domainLabel';
import { space } from '@/theme/tokens';

/**
 * "Setting things up" while the server builds the new areas' plans in the background.
 * Safe to leave: the app routes back here on open while anything is still building.
 */
export default function SetupBuildingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { domains, allBuilt, retry, skip } = useDomainBuilds();
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set());

  // Done: go to the review. Nothing left (everything skipped): back to picking areas.
  useEffect(() => {
    if (!allBuilt || !domains) return;
    clearSetupProgress().then(() =>
      router.replace(domains.length > 0 ? '/(auth)/setup-review' : '/(auth)/setup'),
    );
  }, [allBuilt, domains, router]);

  const rows = useMemo<BuildRow[]>(() => {
    // The server builds oldest first, so the first area still building is the one in progress.
    const activeId = domains?.find((d) => d.status === BUILDING)?.id;
    return (domains ?? []).map((d) => ({
      id: d.id,
      name: domainLabel(d),
      state:
        d.status === BUILD_FAILED ? 'failed' : d.status !== BUILDING ? 'done' : d.id === activeId ? 'active' : 'pending',
    }));
  }, [domains]);

  const withBusy = useCallback(async (id: string, action: (id: string) => Promise<void>, failure: string) => {
    setBusyIds((prev) => new Set(prev).add(id));
    try {
      await action(id);
    } catch (error) {
      Alert.alert('Something went wrong', friendlyError('setup-building', error, failure));
    } finally {
      setBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  }, []);

  const onRetry = useCallback((id: string) => withBusy(id, retry, 'Could not retry. Try again in a moment.'), [withBusy, retry]);
  const onSkip = useCallback((id: string) => withBusy(id, skip, 'Could not skip it. Try again in a moment.'), [withBusy, skip]);

  if (!domains) return <StateView loading />;

  return (
    <Screen>
      <View style={[styles.content, { paddingTop: insets.top + space.xl }]}>
        <Rise>
          <StepProgress step={3} total={3} />
          <View style={styles.header}>
            <AppText variant="display">Setting things up for you</AppText>
            <AppText tone="secondary">Plans, metrics and reminders, built around you.</AppText>
          </View>
          <BuildProgress rows={rows} onRetry={onRetry} onSkip={onSkip} busyIds={busyIds} />
        </Rise>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    paddingHorizontal: space.gutter,
  },
  header: {
    gap: space.sm,
    marginTop: space.xxxl,
  },
});

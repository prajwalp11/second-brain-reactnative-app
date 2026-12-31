import { memo, useCallback, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Calendar, ChevronRight, CircleAlert, Flag, Flame, Plus } from 'lucide-react-native';
import { archiveDomain, getDomains, getMilestonesForDomain, MilestoneResponse, retryDomainBuild } from '@/services/domains';
import { friendlyError } from '@/services/errors';
import { usePollWhile } from '@/hooks/usePollWhile';
import { BUILDING, DomainResponse, isBuilt } from '@/types/domain';
import { DOMAIN_TYPES } from '@/constants/domains';
import { AppText, GlassButton, GlassPanel, StateView, TabScreen, TextTone } from '@/components/glass';
import { DomainIcon } from '@/components/icons';
import { PressScale, Rise } from '@/components/motion';
import { colors, icon, radii, space } from '@/theme/tokens';

interface DomainWithMilestone extends DomainResponse {
  nextMilestone: MilestoneResponse | null;
}

const getDomainLabel = (domain: DomainResponse): string =>
  domain.customName || DOMAIN_TYPES.find((d) => d.type === domain.domainType)?.label || domain.domainType;

const getStatusInfo = (domain: DomainResponse): { label: string; tone: TextTone } => {
  if (domain.status === 'PAUSED') return { label: 'Paused', tone: 'warning' };
  if (domain.currentStreak === 0) return { label: 'Needs a log', tone: 'secondary' };
  if (domain.currentStreak >= 3) return { label: 'On track', tone: 'success' };
  return { label: 'Active', tone: 'accent' };
};

const getScheduleSummary = (domain: DomainResponse): string => {
  if (!domain.weeklySchedule) return '';
  const days = domain.weeklySchedule.split(',').length;
  return `${days}x a week`;
};

export default function DomainsScreen() {
  const router = useRouter();
  const [domains, setDomains] = useState<DomainWithMilestone[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadDomains = async () => {
    try {
      const data = await getDomains();
      const activeDomains = data.filter((d) => d.status !== 'ARCHIVED');

      // Fetch next milestone for each domain (areas still being set up have none yet)
      const domainsWithMilestones: DomainWithMilestone[] = await Promise.all(
        activeDomains.map(async (domain) => {
          if (!isBuilt(domain)) return { ...domain, nextMilestone: null };
          try {
            const milestones = await getMilestonesForDomain(domain.id);
            const next = milestones.find((m) => m.status === 'IN_PROGRESS' || m.status === 'UPCOMING') || null;
            return { ...domain, nextMilestone: next };
          } catch {
            return { ...domain, nextMilestone: null };
          }
        })
      );

      setDomains(domainsWithMilestones);
    } catch (error) {
      console.log('Failed to load domains:', error);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  // UI only: whether this tab is on screen, so background-build polling runs only while visible.
  const [focused, setFocused] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      loadDomains();
      return () => setFocused(false);
    }, []),
  );

  // Refresh while an area is being set up, so it turns into a normal row when ready.
  usePollWhile(focused && domains.some((d) => d.status === BUILDING), loadDomains, 5000);

  const retryBuild = useCallback(async (id: string) => {
    try {
      await retryDomainBuild(id);
      await loadDomains();
    } catch (error) {
      Alert.alert('Could not retry', friendlyError('domains:retry', error, 'Try again in a moment.'));
    }
  }, []);

  const removeUnbuilt = useCallback(async (id: string) => {
    try {
      await archiveDomain(id);
      await loadDomains();
    } catch (error) {
      Alert.alert('Could not remove', friendlyError('domains:remove', error, 'Try again in a moment.'));
    }
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadDomains();
  }, []);

  const openDomain = useCallback(
    (id: string) => router.push({ pathname: '/domain-detail', params: { domainId: id } }),
    [router],
  );

  if (isLoading) {
    return <StateView loading />;
  }

  return (
    <TabScreen refreshing={refreshing} onRefresh={onRefresh}>
      <Rise>
        <AppText variant="display" style={styles.title}>
          Your areas
        </AppText>

        {domains.length === 0 ? (
          <AppText tone="secondary" style={styles.empty}>
            Add the first thing you want to track and we will build the plan.
          </AppText>
        ) : (
          <GlassPanel padded={false}>
            {domains.map((domain, i) => (
              isBuilt(domain) ? (
                <DomainRow key={domain.id} domain={domain} divider={i > 0} onOpen={openDomain} />
              ) : (
                <UnbuiltDomainRow
                  key={domain.id}
                  domain={domain}
                  divider={i > 0}
                  onRetry={retryBuild}
                  onRemove={removeUnbuilt}
                />
              )
            ))}
          </GlassPanel>
        )}

        <GlassButton
          label="Add an area"
          variant="glass"
          icon={<Plus size={icon.small} color={colors.text} strokeWidth={icon.stroke} />}
          onPress={() => router.push('/add-domain')}
          style={styles.add}
        />
      </Rise>
    </TabScreen>
  );
}

/** An area whose plan is still being made in the background, or failed to be made. Not openable yet. */
const UnbuiltDomainRow = memo(function UnbuiltDomainRow({
  domain,
  divider,
  onRetry,
  onRemove,
}: {
  domain: DomainResponse;
  divider: boolean;
  onRetry: (id: string) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const building = domain.status === BUILDING;
  const run = (action: (id: string) => Promise<void>) => async () => {
    setBusy(true);
    await action(domain.id);
    setBusy(false);
  };

  return (
    <View
      style={[styles.row, divider && styles.divider]}
      accessibilityLabel={`${getDomainLabel(domain)}. ${building ? 'Setting up' : 'Could not set up'}`}
    >
      <View style={styles.rowHead}>
        <View style={styles.iconTile}>
          <DomainIcon type={domain.domainType} size={icon.small + 2} color={colors.textMuted} />
        </View>
        <View style={styles.rowTitle}>
          <AppText variant="rowMedium" numberOfLines={1}>
            {getDomainLabel(domain)}
          </AppText>
          <AppText variant="caption" tone={building ? 'muted' : 'danger'}>
            {building ? 'Setting up' : 'Could not set up'}
          </AppText>
        </View>
        {building ? (
          <ActivityIndicator size="small" color={colors.accent} />
        ) : (
          <CircleAlert size={icon.small} color={colors.danger} strokeWidth={icon.stroke} />
        )}
      </View>

      <AppText tone="secondary">
        {building ? 'Your plan is being made. This takes a minute or two.' : 'Something went wrong while making the plan.'}
      </AppText>

      {!building ? (
        <View style={styles.unbuiltActions}>
          <GlassButton label="Retry" compact onPress={run(onRetry)} disabled={busy} />
          <GlassButton label="Remove" variant="text" compact onPress={run(onRemove)} disabled={busy} />
        </View>
      ) : null}
    </View>
  );
});

const DomainRow = memo(function DomainRow({
  domain,
  divider,
  onOpen,
}: {
  domain: DomainWithMilestone;
  divider: boolean;
  onOpen: (id: string) => void;
}) {
  const status = getStatusInfo(domain);
  const scheduleSummary = getScheduleSummary(domain);
  const m = domain.nextMilestone;
  const pct = m && m.currentValue != null && m.targetValue ? Math.round((m.currentValue / m.targetValue) * 100) : null;

  return (
    <PressScale
      onPress={() => onOpen(domain.id)}
      accessibilityRole="button"
      accessibilityLabel={`${getDomainLabel(domain)}. ${status.label}`}
      style={[styles.row, divider && styles.divider]}
    >
      <View style={styles.rowHead}>
        <View style={styles.iconTile}>
          <DomainIcon type={domain.domainType} size={icon.small + 2} color={colors.accent} />
        </View>
        <View style={styles.rowTitle}>
          <AppText variant="rowMedium" numberOfLines={1}>
            {getDomainLabel(domain)}
          </AppText>
          <AppText variant="caption" tone={status.tone}>
            {status.label}
          </AppText>
        </View>
        <ChevronRight size={icon.small} color={colors.textMuted} strokeWidth={icon.stroke} />
      </View>

      <AppText tone="secondary" numberOfLines={2}>
        {domain.planDescription || 'No plan yet'}
      </AppText>

      <View style={styles.meta}>
        {scheduleSummary ? (
          <View style={styles.metaItem}>
            <Calendar size={14} color={colors.textMuted} strokeWidth={icon.stroke} />
            <AppText variant="caption" tone="muted">
              {scheduleSummary}
            </AppText>
          </View>
        ) : null}
        {domain.currentStreak > 0 ? (
          <View style={styles.metaItem}>
            <Flame size={14} color={colors.accent} strokeWidth={icon.stroke} />
            <AppText variant="caption" tone="muted">
              {`${domain.currentStreak} day streak`}
            </AppText>
          </View>
        ) : null}
      </View>

      {m ? (
        <View style={styles.metaItem}>
          <Flag size={14} color={colors.textMuted} strokeWidth={icon.stroke} />
          <AppText variant="caption" tone="secondary" numberOfLines={1} style={styles.flex}>
            {`Next: ${m.label}${pct != null ? `, ${pct}%` : ''}`}
          </AppText>
        </View>
      ) : null}
    </PressScale>
  );
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  title: {
    marginBottom: space.xxl,
  },
  empty: {
    marginBottom: space.lg,
  },
  row: {
    paddingHorizontal: space.xl,
    paddingVertical: space.lg,
    gap: space.sm,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairline,
  },
  rowHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  iconTile: {
    width: 40,
    height: 40,
    borderRadius: radii.input - 6,
    backgroundColor: colors.glassFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    flex: 1,
    gap: 2,
  },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.lg,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 2,
  },
  unbuiltActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  add: {
    marginTop: space.xl,
  },
});

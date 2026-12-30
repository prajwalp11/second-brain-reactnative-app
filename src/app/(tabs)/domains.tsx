import { memo, useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Calendar, ChevronRight, Flag, Flame, Plus } from 'lucide-react-native';
import { getDomains, getMilestonesForDomain, MilestoneResponse } from '@/services/domains';
import { DomainResponse } from '@/types/domain';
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

      // Fetch next milestone for each domain
      const domainsWithMilestones: DomainWithMilestone[] = await Promise.all(
        activeDomains.map(async (domain) => {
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

  useFocusEffect(
    useCallback(() => {
      loadDomains();
    }, []),
  );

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
              <DomainRow key={domain.id} domain={domain} divider={i > 0} onOpen={openDomain} />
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
  add: {
    marginTop: space.xl,
  },
});

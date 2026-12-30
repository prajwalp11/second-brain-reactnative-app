import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CircleCheck, Pause, Play, Sparkles, Trash2, X } from 'lucide-react-native';
import { getDomains, getPRsForDomain, getMilestonesForDomain, pauseDomain, resumeDomain, archiveDomain, MilestoneResponse } from '@/services/domains';
import { DomainResponse } from '@/types/domain';
import { PersonalRecordResponse } from '@/types/session';
import { DOMAIN_TYPES } from '@/constants/domains';
import { AppText, GlassButton, GlassPanel, IconButton, Screen, StateView } from '@/components/glass';
import { DomainIcon } from '@/components/icons';
import { Rise } from '@/components/motion';
import { colors, icon, radii, space } from '@/theme/tokens';

const formatNumber = (n: number) => (n % 1 === 0 ? `${n}` : n.toFixed(1));

export default function DomainDetailModal() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { domainId } = useLocalSearchParams<{ domainId: string }>();

  const [domain, setDomain] = useState<DomainResponse | null>(null);
  const [prs, setPrs] = useState<PersonalRecordResponse[]>([]);
  const [milestones, setMilestones] = useState<MilestoneResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadDetail() {
      try {
        const [domains, prData, milestoneData] = await Promise.all([
          getDomains(),
          getPRsForDomain(domainId),
          getMilestonesForDomain(domainId),
        ]);
        const found = domains.find((d) => d.id === domainId) || null;
        setDomain(found);
        setPrs(prData);
        setMilestones(milestoneData);
      } catch (error) {
        console.log('Failed to load domain detail:', error);
      } finally {
        setIsLoading(false);
      }
    }
    if (domainId) loadDetail();
  }, [domainId]);

  const getDomainLabel = (d: DomainResponse): string => {
    return d.customName || DOMAIN_TYPES.find((dt) => dt.type === d.domainType)?.label || d.domainType;
  };

  const parseDayTags = (schedule: string | null): string[] => {
    if (!schedule) return [];
    return schedule.split(',').map((d) => d.trim());
  };

  if (isLoading || !domain) {
    return <StateView loading opaque />;
  }

  const days = parseDayTags(domain.weeklySchedule);
  const activeMilestones = milestones.filter((m) => m.status === 'IN_PROGRESS' || m.status === 'UPCOMING');
  const completedMilestones = milestones.filter((m) => m.status === 'DONE');
  const isPaused = domain.status === 'PAUSED';

  const handleEditWithAi = () => {
    router.back();
    // Navigate to AI tab with domain pre-selected in ADJUST_PLAN mode
    setTimeout(() => {
      router.push({
        pathname: '/(tabs)/ai',
        params: { domainId, chatMode: 'ADJUST_PLAN' },
      });
    }, 300);
  };

  const handlePauseResume = () => {
    if (domain.status === 'PAUSED') {
      Alert.alert('Resume this area?', 'Tasks and nudges will start again.', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Resume',
          onPress: async () => {
            try {
              await resumeDomain(domainId);
              Alert.alert('Resumed', 'This area is active again.');
              router.back();
            } catch (e) {
              Alert.alert('Could not resume', 'Try again in a moment.');
            }
          },
        },
      ]);
    } else {
      Alert.alert('Pause this area?', 'Tasks and nudges stop until you resume.', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Pause',
          onPress: async () => {
            try {
              await pauseDomain(domainId);
              Alert.alert('Paused', 'No tasks or nudges until you resume.');
              router.back();
            } catch (e) {
              Alert.alert('Could not pause', 'Try again in a moment.');
            }
          },
        },
      ]);
    }
  };

  const handleDelete = () => {
    Alert.alert('Delete this area?', 'This removes it and all its data from your dashboard.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await archiveDomain(domainId);
            router.back();
          } catch (e) {
            Alert.alert('Could not delete', 'Try again in a moment.');
          }
        },
      },
    ]);
  };

  return (
    <Screen opaque>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.huge }]}
      >
        <Rise>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.iconTile}>
              <DomainIcon type={domain.domainType} size={26} color={colors.accent} />
            </View>
            <View style={styles.headerText}>
              <AppText variant="title" numberOfLines={2}>
                {getDomainLabel(domain)}
              </AppText>
              <AppText tone="secondary">{`${domain.currentStreak} day streak, best ${domain.longestStreak}`}</AppText>
            </View>
            <IconButton icon={X} accessibilityLabel="Close" onPress={() => router.back()} />
          </View>

          {/* Personal records */}
          {prs.length > 0 && (
            <View style={styles.section}>
              <AppText variant="heading">Personal records</AppText>
              <View style={styles.prGrid}>
                {prs.map((pr, idx) => (
                  <GlassPanel key={idx} radius={radii.tile} style={styles.prTile}>
                    <AppText variant="metric">{formatNumber(pr.value)}</AppText>
                    <AppText variant="caption" tone="secondary" numberOfLines={2}>
                      {`${pr.unit ? `${pr.unit}, ` : ''}${pr.label || pr.metricKey}`}
                    </AppText>
                  </GlassPanel>
                ))}
              </View>
            </View>
          )}

          {/* Active milestones */}
          {activeMilestones.length > 0 && (
            <View style={styles.section}>
              <AppText variant="heading">Milestones</AppText>
              {activeMilestones.map((m) => {
                const progress = m.currentValue && m.targetValue ? Math.min(m.currentValue / m.targetValue, 1) : 0;
                return (
                  <View key={m.id} style={styles.milestone}>
                    <View style={styles.milestoneHead}>
                      <AppText style={styles.flex}>{m.label}</AppText>
                      <AppText variant="captionMedium" tone="secondary">
                        {`${m.currentValue != null ? formatNumber(m.currentValue) : '0'} / ${m.targetValue}${m.unit ? ` ${m.unit}` : ''}`}
                      </AppText>
                    </View>
                    <View style={styles.track}>
                      <View style={[styles.fill, { width: `${progress * 100}%` }]} />
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {/* Plan */}
          {domain.planDescription ? (
            <GlassPanel strong style={styles.section}>
              <AppText variant="heading">Your plan</AppText>
              <AppText tone="secondary">{domain.planDescription}</AppText>
              {days.length > 0 && (
                <View style={styles.days}>
                  {days.map((day) => (
                    <View key={day} style={styles.dayTag}>
                      <AppText variant="captionMedium">{day}</AppText>
                    </View>
                  ))}
                </View>
              )}
            </GlassPanel>
          ) : null}

          {/* Completed milestones */}
          {completedMilestones.length > 0 && (
            <View style={styles.section}>
              <AppText variant="heading">{`Reached (${completedMilestones.length})`}</AppText>
              {completedMilestones.map((m) => (
                <View key={m.id} style={styles.completed}>
                  <CircleCheck size={icon.small} color={colors.success} strokeWidth={icon.stroke} />
                  <AppText tone="secondary" style={styles.flex}>
                    {`${m.label}, ${m.targetValue}${m.unit ? ` ${m.unit}` : ''}`}
                  </AppText>
                </View>
              ))}
            </View>
          )}

          {/* Actions */}
          <View style={styles.actions}>
            <GlassButton
              label="Change the plan with AI"
              icon={<Sparkles size={icon.small} color={colors.primaryButtonText} strokeWidth={icon.stroke} />}
              onPress={handleEditWithAi}
            />
            <GlassButton
              label={isPaused ? 'Resume this area' : 'Pause this area'}
              variant="glass"
              icon={
                isPaused ? (
                  <Play size={icon.small} color={colors.text} strokeWidth={icon.stroke} />
                ) : (
                  <Pause size={icon.small} color={colors.text} strokeWidth={icon.stroke} />
                )
              }
              onPress={handlePauseResume}
            />
            <GlassButton
              label="Delete this area"
              variant="text"
              icon={<Trash2 size={icon.small} color={colors.danger} strokeWidth={icon.stroke} />}
              onPress={handleDelete}
              style={styles.deleteBtn}
            />
          </View>
        </Rise>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    paddingHorizontal: space.gutter,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    marginBottom: space.xxl,
  },
  iconTile: {
    width: 52,
    height: 52,
    borderRadius: radii.input,
    backgroundColor: colors.glassFill,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderTopColor: colors.glassTopEdge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
    gap: space.xs,
  },
  section: {
    gap: space.md,
    marginBottom: space.xxl,
  },
  prGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.md,
  },
  prTile: {
    flexGrow: 1,
    flexBasis: '45%',
    gap: space.xs,
  },
  milestone: {
    gap: space.sm,
  },
  milestoneHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  track: {
    height: 6,
    borderRadius: radii.round,
    backgroundColor: colors.glassFill,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radii.round,
    backgroundColor: colors.accent,
  },
  days: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
  },
  dayTag: {
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radii.chip,
    backgroundColor: colors.glassSelected,
  },
  completed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  actions: {
    gap: space.md,
    marginTop: space.sm,
  },
  deleteBtn: {
    alignSelf: 'center',
  },
});

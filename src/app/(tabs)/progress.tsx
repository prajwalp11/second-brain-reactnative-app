import { useEffect, useState, useCallback } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { ChartColumn, Lightbulb, TrendingDown, TrendingUp, Trophy } from 'lucide-react-native';
import { getDomains } from '@/services/domains';
import {
  getMetricProgress,
  getMilestonesForDomain,
  getMetricsForDomain,
  getInsights,
  MilestoneResponse,
  TimeSeriesPoint,
  InsightsResponse,
} from '@/services/progress';
import { getPRsForDomain } from '@/services/domains';
import { DomainResponse } from '@/types/domain';
import { MetricDefinitionResponse, PersonalRecordResponse } from '@/types/session';
import { DOMAIN_TYPES } from '@/constants/domains';
import { AppText, GlassChip, GlassPanel, SectionHeader, StateView, TabScreen, TextTone } from '@/components/glass';
import { BarChart } from '@/components/charts/BarChart';
import { DomainIcon } from '@/components/icons';
import { Rise } from '@/components/motion';
import { colors, icon, radii, space } from '@/theme/tokens';

// ─── Constants ───────────────────────────────────────────────────────────────

const MILESTONE_STATUS_CONFIG: Record<string, { label: string; tone: TextTone }> = {
  UPCOMING: { label: 'Upcoming', tone: 'muted' },
  IN_PROGRESS: { label: 'In progress', tone: 'accent' },
  DONE: { label: 'Reached', tone: 'success' },
  MISSED: { label: 'Missed', tone: 'danger' },
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getDomainLabel(domain: DomainResponse): string {
  return domain.customName || DOMAIN_TYPES.find((d) => d.type === domain.domainType)?.label || domain.domainType;
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatLocalDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

// ─── Main Screen ─────────────────────────────────────────────────────────────

export default function ProgressScreen() {
  // ─── State ─────────────────────────────────────────────────────────────────
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [domains, setDomains] = useState<DomainResponse[]>([]);
  const [selectedDomainId, setSelectedDomainId] = useState<string | null>(null);

  // Metrics + Chart
  const [metrics, setMetrics] = useState<MetricDefinitionResponse[]>([]);
  const [selectedMetricKey, setSelectedMetricKey] = useState<string | null>(null);
  const [chartData, setChartData] = useState<TimeSeriesPoint[]>([]);
  const [chartLoading, setChartLoading] = useState(false);

  // PRs
  const [prs, setPrs] = useState<PersonalRecordResponse[]>([]);

  // Milestones
  const [milestones, setMilestones] = useState<MilestoneResponse[]>([]);

  // Insights
  const [insights, setInsights] = useState<InsightsResponse | null>(null);

  // ─── Data Loading ──────────────────────────────────────────────────────────

  const loadDomains = async () => {
    try {
      const data = await getDomains();
      const active = data.filter((d) => d.status === 'ACTIVE');
      setDomains(active);
      if (active.length > 0 && !selectedDomainId) {
        setSelectedDomainId(active[0].id);
      }
    } catch (err) {
      console.error('[Progress] Failed to load domains:', err);
    }
  };

  const loadMetricsForDomain = async (domainId: string) => {
    try {
      const data = await getMetricsForDomain(domainId);
      setMetrics(data);
      const prMetric = data.find((m) => m.isPR);
      const tracked = data.find((m) => m.isTrackedPerSession);
      setSelectedMetricKey(prMetric?.metricKey ?? tracked?.metricKey ?? data[0]?.metricKey ?? null);
    } catch (err) {
      console.error('[Progress] Failed to load metrics:', err);
      setMetrics([]);
      setSelectedMetricKey(null);
    }
  };

  const loadChartData = async (domainId: string, metricKey: string) => {
    setChartLoading(true);
    try {
      const to = new Date();
      const from = new Date();
      from.setDate(from.getDate() - 60);

      const data = await getMetricProgress(domainId, metricKey, formatLocalDate(from), formatLocalDate(to));
      setChartData(data.timeSeries ?? []);
    } catch (err) {
      console.error('[Progress] Failed to load chart data:', err);
      setChartData([]);
    } finally {
      setChartLoading(false);
    }
  };

  const loadPRs = async (domainId: string) => {
    try {
      const data = await getPRsForDomain(domainId);
      setPrs(data);
    } catch (err) {
      console.error('[Progress] Failed to load PRs:', err);
      setPrs([]);
    }
  };

  const loadMilestones = async (domainId: string) => {
    try {
      const data = await getMilestonesForDomain(domainId);
      setMilestones(data);
    } catch (err) {
      console.error('[Progress] Failed to load milestones:', err);
      setMilestones([]);
    }
  };

  const loadInsights = async (domainId: string) => {
    try {
      const data = await getInsights(domainId);
      setInsights(data);
    } catch (err) {
      console.error('[Progress] Failed to load insights:', err);
      setInsights(null);
    }
  };

  // ─── Effects ───────────────────────────────────────────────────────────────

  useEffect(() => {
    loadInitial();
  }, []);

  // Reload the selected domain's data each time the tab regains focus.
  useFocusEffect(
    useCallback(() => {
      if (selectedDomainId) {
        loadMetricsForDomain(selectedDomainId);
        loadPRs(selectedDomainId);
        loadMilestones(selectedDomainId);
        loadInsights(selectedDomainId);
      }
    }, [selectedDomainId]),
  );

  useEffect(() => {
    if (selectedDomainId) {
      loadMetricsForDomain(selectedDomainId);
      loadPRs(selectedDomainId);
      loadMilestones(selectedDomainId);
      loadInsights(selectedDomainId);
    }
  }, [selectedDomainId]);

  useEffect(() => {
    if (selectedDomainId && selectedMetricKey) {
      loadChartData(selectedDomainId, selectedMetricKey);
    }
  }, [selectedDomainId, selectedMetricKey]);

  const loadInitial = async () => {
    setIsLoading(true);
    await loadDomains();
    setIsLoading(false);
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadDomains();
    if (selectedDomainId) {
      await Promise.all([
        loadMetricsForDomain(selectedDomainId),
        loadPRs(selectedDomainId),
        loadMilestones(selectedDomainId),
        loadInsights(selectedDomainId),
      ]);
      if (selectedMetricKey) {
        await loadChartData(selectedDomainId, selectedMetricKey);
      }
    }
    setRefreshing(false);
  }, [selectedDomainId, selectedMetricKey]);

  // ─── Derived Data ──────────────────────────────────────────────────────────

  const selectedDomain = domains.find((d) => d.id === selectedDomainId);
  const selectedMetric = metrics.find((m) => m.metricKey === selectedMetricKey);
  const trackableMetrics = metrics.filter((m) => m.isPR || m.isTrackedPerSession);

  const activeMilestones = milestones.filter((m) => m.status !== 'DONE');
  const doneMilestones = milestones.filter((m) => m.status === 'DONE');

  // Prepare bar chart data — last 8 sessions
  const recentChartData = chartData.slice(-8);

  const bars = recentChartData.map((p) => {
    const d = new Date(p.date + 'T00:00:00');
    return { label: `${d.getDate()}/${d.getMonth() + 1}`, value: p.value };
  });

  // ─── Loading / Empty States ────────────────────────────────────────────────

  if (isLoading) {
    return <StateView loading />;
  }

  if (domains.length === 0) {
    return <StateView message="No active areas yet. Add one to start tracking progress." />;
  }

  const hasInsights =
    !!insights && (insights.highlights.length > 0 || insights.patterns.length > 0 || insights.suggestions.length > 0);

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <TabScreen refreshing={refreshing} onRefresh={onRefresh}>
      <Rise>
        <AppText variant="display" style={styles.title}>
          Progress
        </AppText>

        {/* Area filter */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.bleed}>
          {domains.map((domain) => {
            const isSelected = domain.id === selectedDomainId;
            return (
              <GlassChip
                key={domain.id}
                label={getDomainLabel(domain)}
                selected={isSelected}
                showCheck={false}
                onPress={() => setSelectedDomainId(domain.id)}
                leading={
                  <DomainIcon type={domain.domainType} size={icon.small} color={isSelected ? colors.accent : colors.textSecondary} />
                }
              />
            );
          })}
        </ScrollView>

        {/* Chart */}
        <GlassPanel strong style={styles.section}>
          <View>
            <AppText variant="heading">{selectedMetric?.label ?? 'Performance'}</AppText>
            <AppText variant="caption" tone="secondary">
              {recentChartData.length > 0
                ? `Last ${recentChartData.length} ${recentChartData.length === 1 ? 'session' : 'sessions'}${selectedMetric?.unit ? `, in ${selectedMetric.unit}` : ''}`
                : 'No sessions yet'}
            </AppText>
          </View>

          {trackableMetrics.length > 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.metricChips}>
              {trackableMetrics.map((metric) => (
                <GlassChip
                  key={metric.metricKey}
                  label={metric.label}
                  selected={metric.metricKey === selectedMetricKey}
                  showCheck={false}
                  onPress={() => setSelectedMetricKey(metric.metricKey)}
                />
              ))}
            </ScrollView>
          )}

          {chartLoading ? (
            <View style={styles.chartPlaceholder}>
              <ActivityIndicator size="small" color={colors.accent} />
            </View>
          ) : recentChartData.length < 2 ? (
            <View style={styles.chartPlaceholder}>
              <ChartColumn size={28} color={colors.textMuted} strokeWidth={icon.stroke} />
              <AppText variant="caption" tone="secondary" center>
                Log a couple more sessions to see a chart.
              </AppText>
            </View>
          ) : (
            <>
              <BarChart data={bars} />
              <ChartTrend data={recentChartData} unit={selectedMetric?.unit ?? ''} />
            </>
          )}
        </GlassPanel>

        {/* Personal records */}
        <View style={styles.section}>
          <SectionHeader title="Personal records" />
          {prs.length === 0 ? (
            <AppText tone="secondary">No records yet. They show up as you log.</AppText>
          ) : (
            <View style={styles.prGrid}>
              {prs.map((pr) => (
                <PRCard key={`${pr.metricKey}-${pr.domainId}`} pr={pr} />
              ))}
            </View>
          )}
        </View>

        {/* AI insights */}
        {hasInsights && insights && (
          <GlassPanel style={styles.section}>
            <View style={styles.iconHead}>
              <Lightbulb size={icon.small} color={colors.accent} strokeWidth={icon.stroke} />
              <AppText variant="heading">What we noticed</AppText>
            </View>
            <InsightGroup title="Highlights" items={insights.highlights} />
            <InsightGroup title="Patterns" items={insights.patterns} />
            <InsightGroup title="Suggestions" items={insights.suggestions} />
          </GlassPanel>
        )}

        {/* Milestones */}
        <View style={styles.section}>
          <SectionHeader title="Milestones" />
          {milestones.length === 0 ? (
            <AppText tone="secondary">No milestones yet.</AppText>
          ) : (
            <GlassPanel padded={false}>
              {activeMilestones.map((m, i) => (
                <MilestoneRow key={m.id} milestone={m} divider={i > 0} />
              ))}
              {doneMilestones.length > 0 && (
                <AppText
                  variant="captionMedium"
                  tone="muted"
                  style={[styles.completedLabel, activeMilestones.length > 0 && styles.divider]}
                >
                  Reached
                </AppText>
              )}
              {doneMilestones.map((m) => (
                <MilestoneRow key={m.id} milestone={m} divider />
              ))}
            </GlassPanel>
          )}
        </View>

        {/* Tasks are shown on Home (same getTasks API) — not repeated here. */}
      </Rise>
    </TabScreen>
  );
}

// ─── Chart Trend ─────────────────────────────────────────────────────────────

function ChartTrend({ data, unit }: { data: TimeSeriesPoint[]; unit: string }) {
  const first = data[0].value;
  const last = data[data.length - 1].value;
  const diff = last - first;
  const isUp = diff >= 0;
  const diffDisplay = Math.abs(diff) % 1 === 0 ? Math.abs(diff) : Math.abs(diff).toFixed(1);
  const Trend = isUp ? TrendingUp : TrendingDown;
  const tone: TextTone = isUp ? 'success' : 'danger';

  return (
    <View style={styles.trend}>
      <Trend size={icon.small} color={isUp ? colors.success : colors.danger} strokeWidth={icon.stroke} />
      <AppText variant="captionMedium" tone={tone}>
        {`${isUp ? '+' : '-'}${diffDisplay}${unit ? ` ${unit}` : ''}`}
      </AppText>
      <AppText variant="caption" tone="muted" style={styles.flex} numberOfLines={1}>
        {`${first}${unit} to ${last}${unit} over ${data.length} sessions`}
      </AppText>
    </View>
  );
}

// ─── PR tile ─────────────────────────────────────────────────────────────────

function PRCard({ pr }: { pr: PersonalRecordResponse }) {
  const delta = pr.delta != null ? pr.delta : null;
  const deltaDisplay = delta != null ? (delta > 0 ? `+${delta}` : `${delta}`) : null;

  return (
    <GlassPanel radius={radii.tile} style={styles.prTile}>
      <View style={styles.iconHead}>
        <Trophy size={14} color={colors.accent} strokeWidth={icon.stroke} />
        <AppText variant="caption" tone="secondary" numberOfLines={1} style={styles.flex}>
          {pr.label}
        </AppText>
      </View>
      <AppText variant="metric">{`${pr.value}${pr.unit ? ` ${pr.unit}` : ''}`}</AppText>
      <View style={styles.prFooter}>
        {deltaDisplay && (
          <AppText variant="micro" tone={(delta ?? 0) > 0 ? 'success' : 'danger'}>
            {`${deltaDisplay}${pr.unit}`}
          </AppText>
        )}
        <AppText variant="micro" tone="muted">
          {formatDate(pr.achievedAt)}
        </AppText>
      </View>
    </GlassPanel>
  );
}

// ─── Insight group ───────────────────────────────────────────────────────────

function InsightGroup({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <View style={styles.insightGroup}>
      <AppText variant="captionMedium" tone="secondary">
        {title}
      </AppText>
      {items.map((item, i) => (
        <View key={i} style={styles.bulletRow}>
          <View style={styles.bullet} />
          <AppText style={styles.flex}>{item}</AppText>
        </View>
      ))}
    </View>
  );
}

// ─── Milestone row ───────────────────────────────────────────────────────────

function MilestoneRow({ milestone, divider }: { milestone: MilestoneResponse; divider?: boolean }) {
  const config = MILESTONE_STATUS_CONFIG[milestone.status] ?? MILESTONE_STATUS_CONFIG.UPCOMING;
  const progress = milestone.progressPercent != null ? Math.min(milestone.progressPercent, 100) : 0;
  const currentDisplay = milestone.currentValue != null ? milestone.currentValue : 0;
  const isDone = milestone.status === 'DONE';

  return (
    <View style={[styles.milestone, divider && styles.divider]}>
      <View style={styles.milestoneHead}>
        <AppText variant="row" style={styles.flex} numberOfLines={2}>
          {milestone.label}
        </AppText>
        <AppText variant="captionMedium" tone={config.tone}>
          {config.label}
        </AppText>
      </View>

      {/* Progress bar — only while in progress; a DONE milestone doesn't need a bar. */}
      {!isDone && (
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${progress}%` }]} />
        </View>
      )}

      <View style={styles.milestoneValues}>
        <AppText variant="caption" tone="secondary">
          {isDone
            ? `Target ${milestone.targetValue}${milestone.unit ? ` ${milestone.unit}` : ''} reached`
            : `${currentDisplay} / ${milestone.targetValue}${milestone.unit ? ` ${milestone.unit}` : ''}`}
        </AppText>
        {milestone.deadline && (
          <AppText variant="caption" tone="muted">{`Due ${formatDate(milestone.deadline)}`}</AppText>
        )}
      </View>
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  flex: { flex: 1 },
  title: {
    marginBottom: space.xl,
  },
  bleed: {
    marginHorizontal: -space.gutter,
  },
  chips: {
    gap: space.sm,
    paddingHorizontal: space.gutter,
  },
  metricChips: {
    gap: space.sm,
  },
  section: {
    marginTop: space.xxl,
    gap: space.md,
  },
  chartPlaceholder: {
    height: 180,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  trend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  iconHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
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
  prFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  insightGroup: {
    gap: space.sm,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.md,
  },
  bullet: {
    width: 5,
    height: 5,
    borderRadius: radii.round,
    backgroundColor: colors.accent,
    marginTop: 9,
  },
  milestone: {
    paddingHorizontal: space.xl,
    paddingVertical: space.lg,
    gap: space.sm,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairline,
  },
  milestoneHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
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
  milestoneValues: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: space.md,
  },
  completedLabel: {
    paddingHorizontal: space.xl,
    paddingTop: space.lg,
  },
});

import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation } from 'expo-router';
import { ChevronLeft, ChevronRight, Circle, History, Plus } from 'lucide-react-native';
import { getDomains } from '@/services/domains';
import { getMetricsForDomain, createSessionLog, getLogsForDomain } from '@/services/sessions';
import { getTasks } from '@/services/progress';
import { updateTaskStatus } from '@/services/tasks';
import { DomainResponse } from '@/types/domain';
import { TaskResponse } from '@/types/dashboard';
import { MetricDefinitionResponse, FeelLabel, CreateSessionLogRequest, SessionLogResponse } from '@/types/session';
import { DOMAIN_TYPES } from '@/constants/domains';
import { AppText, GlassButton, GlassChip, GlassInput, GlassPanel, Sheet, StateView, TabScreen } from '@/components/glass';
import { FEEL_OPTIONS, FeelPicker, MetricFields } from '@/components/log/SessionFields';
import { DomainIcon, FeelIcon } from '@/components/icons';
import { PressScale, Rise } from '@/components/motion';
import { colors, icon, space, touch } from '@/theme/tokens';
import { friendlyError } from '@/services/errors';

const SESSION_TYPE_PLACEHOLDERS: Record<string, string> = {
  GYM: 'e.g. Push day, Pull day, Leg day',
  RUNNING: 'e.g. Easy run, Intervals, Long run',
  GUITAR: 'e.g. Scales, Song practice, Theory',
  CHESS: 'e.g. Puzzles, Rapid game, Opening study',
  READING: 'e.g. Fiction, Non-fiction, Textbook',
  LANGUAGE: 'e.g. Vocabulary, Grammar, Conversation',
  SWIMMING: 'e.g. Laps, Drills, Open water',
  MEDITATION: 'e.g. Guided, Breathing, Body scan',
  NUTRITION: 'e.g. Meal prep, Tracking, Fasting',
  SLEEP: 'e.g. Nap, Night sleep, Recovery',
};
const DEFAULT_SESSION_TYPE_PLACEHOLDER = 'e.g. Practice, Study, Drill';

export default function LogScreen() {
  const navigation = useNavigation();

  // Data
  const [domains, setDomains] = useState<DomainResponse[]>([]);
  const [metrics, setMetrics] = useState<MetricDefinitionResponse[]>([]);

  // Loading states
  const [isLoadingDomains, setIsLoadingDomains] = useState(true);
  const [isLoadingMetrics, setIsLoadingMetrics] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Form state
  const [selectedDomainId, setSelectedDomainId] = useState<string | null>(null);
  const [sessionType, setSessionType] = useState('');
  const [metricValues, setMetricValues] = useState<Record<string, string>>({});
  const [selectedFeel, setSelectedFeel] = useState<FeelLabel | null>(null);
  const [notes, setNotes] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('');

  // Task-driven logging: today's open tasks for the selected domain + which one is being logged.
  const [todaysTasks, setTodaysTasks] = useState<TaskResponse[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [taskChosen, setTaskChosen] = useState(false); // true once user picks a task OR "something else"

  // History overlay
  const [historyDomain, setHistoryDomain] = useState<DomainResponse | null>(null);
  const [historyLogs, setHistoryLogs] = useState<SessionLogResponse[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyPickerOpen, setHistoryPickerOpen] = useState(false);

  const pickHistoryDomain = (domain: DomainResponse) => {
    setHistoryPickerOpen(false);
    openHistory(domain);
  };

  const openHistory = async (domain: DomainResponse) => {
    setHistoryDomain(domain);
    setHistoryLoading(true);
    try {
      const logs = await getLogsForDomain(domain.id);
      setHistoryLogs(logs);
    } catch (error) {
      console.log('Failed to load history:', error);
      setHistoryLogs([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const closeHistory = () => {
    setHistoryDomain(null);
    setHistoryLogs([]);
  };

  // Reload domains every time the tab is focused
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      loadDomains();
    });
    return unsubscribe;
  }, [navigation]);

  const loadDomains = async () => {
    try {
      const data = await getDomains();
      setDomains(data.filter((d) => d.status === 'ACTIVE'));
    } catch (error) {
      console.log('Failed to load domains:', error);
    } finally {
      setIsLoadingDomains(false);
    }
  };

  // Load metrics when domain changes
  useEffect(() => {
    if (!selectedDomainId) {
      setMetrics([]);
      setMetricValues({});
      setTodaysTasks([]);
      setSelectedTaskId(null);
      setTaskChosen(false);
      return;
    }

    async function loadMetrics() {
      setIsLoadingMetrics(true);
      try {
        const data = await getMetricsForDomain(selectedDomainId!);
        setMetrics(data.sort((a, b) => a.displayOrder - b.displayOrder));
        // Reset metric values when domain changes
        setMetricValues({});
      } catch (error) {
        console.log('Failed to load metrics:', error);
        setMetrics([]);
      } finally {
        setIsLoadingMetrics(false);
      }
    }
    loadMetrics();

    // Fetch today's open tasks for this domain to offer the "which task?" step.
    async function loadTodaysTasks() {
      try {
        const now = new Date();
        const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const all = await getTasks({ domainId: selectedDomainId! });
        const todays = all.filter(
          (t) => t.dueDate === today && (t.status === 'TODO' || t.status === 'IN_PROGRESS'),
        );
        setTodaysTasks(todays);
        setSelectedTaskId(null);
        // If there are no tasks today, skip straight to free-text logging.
        setTaskChosen(todays.length === 0);
      } catch (error) {
        console.log('Failed to load today\'s tasks:', error);
        setTodaysTasks([]);
        setTaskChosen(true);
      }
    }
    loadTodaysTasks();
  }, [selectedDomainId]);

  const getDomainLabel = (domain: DomainResponse): string => {
    return domain.customName || DOMAIN_TYPES.find((d) => d.type === domain.domainType)?.label || domain.domainType;
  };

  // Clamp metric input to the metric's declared/inferred bounds as the user types,
  // so values can't exceed e.g. 100% (matches server-side clamping).
  const handleMetricChange = (metric: MetricDefinitionResponse, text: string) => {
    let next = text;
    const parsed = parseFloat(text);
    if (!isNaN(parsed)) {
      let clamped = parsed;
      if (metric.maxValue != null && clamped > metric.maxValue) clamped = metric.maxValue;
      if (metric.minValue != null && clamped < metric.minValue) clamped = metric.minValue;
      if (clamped !== parsed) {
        // Keep the field as a clean string (strips the out-of-range digits the user typed)
        next = String(clamped);
      }
    }
    setMetricValues((prev) => ({ ...prev, [metric.metricKey]: next }));
  };

  const resetForm = () => {
    setSelectedDomainId(null);
    setSessionType('');
    setMetricValues({});
    setSelectedFeel(null);
    setNotes('');
    setDurationMinutes('');
    setTodaysTasks([]);
    setSelectedTaskId(null);
    setTaskChosen(false);
  };

  const handleSave = async () => {
    if (!selectedDomainId) {
      Alert.alert('Pick an area', 'Choose which area this session belongs to.');
      return;
    }

    if (!sessionType.trim()) {
      Alert.alert('What kind of session?', 'Add a short name, like the examples.');
      return;
    }

    const dur = parseInt(durationMinutes, 10);
    if (!durationMinutes.trim() || isNaN(dur) || dur <= 0) {
      Alert.alert('How long was it?', 'Enter the duration in minutes.');
      return;
    }

    // Build metrics map — only include fields with actual values
    const metricsMap: Record<string, number> = {};
    for (const [key, value] of Object.entries(metricValues)) {
      const parsed = parseFloat(value);
      if (!isNaN(parsed)) {
        metricsMap[key] = parsed;
      }
    }

    if (Object.keys(metricsMap).length === 0) {
      Alert.alert('Add a number', 'Fill in at least one metric.');
      return;
    }

    if (!selectedFeel) {
      Alert.alert('How did it feel?', 'Pick one. It helps us read your progress.');
      return;
    }

    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    const request: CreateSessionLogRequest = {
      domainId: selectedDomainId,
      logDate: today,
      metrics: metricsMap,
      sessionType: sessionType.trim(),
      durationMinutes: dur,
      feelLabel: selectedFeel,
      feelScore: { STRONG: 4, OKAY: 3, TIRED: 2, ROUGH: 1 }[selectedFeel],
    };

    if (notes.trim()) request.notes = notes.trim();

    setIsSaving(true);
    try {
      const response = await createSessionLog(request);

      // If the user logged against a specific task, mark THAT task done (nothing else).
      if (selectedTaskId) {
        try {
          await updateTaskStatus(selectedTaskId, 'DONE');
        } catch (e) {
          console.log('Failed to complete task:', e);
        }
      }

      // Show PR celebration if any records were broken
      if (response.newPrs && response.newPrs.length > 0) {
        const prLines = response.newPrs.map((pr) => {
          const delta = pr.delta != null ? ` (${pr.delta > 0 ? '+' : ''}${pr.delta}${pr.unit})` : '';
          return `${pr.label}: ${pr.value}${pr.unit}${delta}`;
        });
        Alert.alert('New personal record', prLines.join('\n'), [{ text: 'Nice', style: 'default' }]);
      } else {
        Alert.alert('Session saved', 'Your progress is up to date.');
      }

      resetForm();
    } catch (error: any) {
      Alert.alert('Could not save', friendlyError('log:save', error, 'Something went wrong. Try again.'));
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoadingDomains) {
    return <StateView loading />;
  }

  const selectedDomain = domains.find((d) => d.id === selectedDomainId);
  const sessionPlaceholder = selectedDomain
    ? SESSION_TYPE_PLACEHOLDERS[selectedDomain.domainType] || DEFAULT_SESSION_TYPE_PLACEHOLDER
    : DEFAULT_SESSION_TYPE_PLACEHOLDER;
  const showForm = !!selectedDomainId && taskChosen;

  return (
    <TabScreen avoidKeyboard>
      <Rise>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <AppText variant="display">Log a session</AppText>
            <AppText tone="secondary">Write down what you did today.</AppText>
          </View>
          {selectedDomainId && (
            <PressScale onPress={resetForm} accessibilityRole="button" accessibilityLabel="Change area" hitSlop={8} style={styles.change}>
              <ChevronLeft size={icon.small} color={colors.textSecondary} strokeWidth={icon.stroke} />
              <AppText variant="captionMedium" tone="secondary">
                Change
              </AppText>
            </PressScale>
          )}
        </View>

        {/* Area selector */}
        {!selectedDomainId ? (
          <>
            {domains.length === 0 ? (
              <AppText tone="secondary">Add an area first, then log sessions here.</AppText>
            ) : (
              <GlassPanel padded={false}>
                {domains.map((domain, i) => (
                  <PressScale
                    key={domain.id}
                    onPress={() => setSelectedDomainId(domain.id)}
                    accessibilityRole="button"
                    accessibilityLabel={getDomainLabel(domain)}
                    style={[styles.listRow, i > 0 && styles.divider]}
                  >
                    <DomainIcon type={domain.domainType} size={icon.row} color={colors.accent} />
                    <AppText variant="row" style={styles.flex} numberOfLines={1}>
                      {getDomainLabel(domain)}
                    </AppText>
                    <ChevronRight size={icon.small} color={colors.textMuted} strokeWidth={icon.stroke} />
                  </PressScale>
                ))}
              </GlassPanel>
            )}
            {domains.length > 0 && (
              <GlassButton
                label="See past sessions"
                variant="text"
                icon={<History size={icon.small} color={colors.textSecondary} strokeWidth={icon.stroke} />}
                onPress={() => setHistoryPickerOpen(true)}
                style={styles.historyBtn}
              />
            )}
          </>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillRow}>
            {domains.map((domain) => {
              const isSelected = selectedDomainId === domain.id;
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
        )}

        {/* Which task are you logging? — only when a domain is picked, tasks exist today, and not yet chosen */}
        {selectedDomainId && !taskChosen && todaysTasks.length > 0 && (
          <View style={styles.section}>
            <AppText variant="heading">What are you logging?</AppText>
            <GlassPanel padded={false}>
              {todaysTasks.map((task, i) => (
                <PressScale
                  key={task.id}
                  onPress={() => {
                    setSelectedTaskId(task.id);
                    if (task.title) setSessionType(task.title);
                    setTaskChosen(true);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={task.title}
                  style={[styles.listRow, i > 0 && styles.divider]}
                >
                  <Circle size={icon.small} color={colors.accent} strokeWidth={icon.stroke} />
                  <AppText variant="row" style={styles.flex}>
                    {task.title}
                  </AppText>
                </PressScale>
              ))}
              <PressScale
                onPress={() => {
                  setSelectedTaskId(null);
                  setTaskChosen(true);
                }}
                accessibilityRole="button"
                accessibilityLabel="Something else"
                style={[styles.listRow, styles.divider]}
              >
                <Plus size={icon.small} color={colors.textSecondary} strokeWidth={icon.stroke} />
                <AppText variant="row" tone="secondary" style={styles.flex}>
                  Something else
                </AppText>
              </PressScale>
            </GlassPanel>
          </View>
        )}

        {showForm && (
          <View style={styles.form}>
            <GlassInput label="What kind?" placeholder={sessionPlaceholder} value={sessionType} onChangeText={setSessionType} />

            <GlassInput
              label="Duration (minutes)"
              placeholder="e.g. 45"
              value={durationMinutes}
              onChangeText={setDurationMinutes}
              keyboardType="numeric"
            />

            <MetricFields metrics={metrics} values={metricValues} loading={isLoadingMetrics} onChange={handleMetricChange} />

            <FeelPicker value={selectedFeel} onChange={setSelectedFeel} />

            <GlassInput
              label="Notes"
              placeholder="Anything worth remembering?"
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              style={styles.notes}
            />

            <GlassButton label="Save session" onPress={handleSave} loading={isSaving} disabled={isSaving} />
          </View>
        )}
      </Rise>

      {/* Log history overlay */}
      <Sheet
        visible={historyDomain !== null}
        title={`${historyDomain ? getDomainLabel(historyDomain) : ''}, past sessions`}
        onClose={closeHistory}
      >
        {historyLoading ? (
          <ActivityIndicator size="large" color={colors.accent} style={styles.sheetLoading} />
        ) : historyLogs.length === 0 ? (
          <AppText tone="secondary" center style={styles.sheetEmpty}>
            No sessions yet.
          </AppText>
        ) : (
          historyLogs.map((log) => (
            <GlassPanel key={log.id} style={styles.historyItem}>
              <View style={styles.historyTop}>
                <AppText variant="captionMedium">{log.logDate}</AppText>
                {log.durationMinutes != null && (
                  <AppText variant="caption" tone="secondary">{`${log.durationMinutes} min`}</AppText>
                )}
              </View>
              {log.sessionType ? <AppText variant="rowMedium">{log.sessionType}</AppText> : null}
              {log.metrics && Object.keys(log.metrics).length > 0 && (
                <AppText variant="caption" tone="secondary">
                  {Object.entries(log.metrics)
                    .map(([k, v]) => `${k}: ${v}`)
                    .join(', ')}
                </AppText>
              )}
              {log.feelLabel ? (
                <View style={styles.historyFeel}>
                  <FeelIcon feel={log.feelLabel} size={14} color={colors.textMuted} />
                  <AppText variant="caption" tone="muted">
                    {FEEL_OPTIONS.find((f) => f.value === log.feelLabel)?.label ?? log.feelLabel}
                  </AppText>
                </View>
              ) : null}
              {log.notes ? (
                <AppText variant="caption" tone="secondary">
                  {log.notes}
                </AppText>
              ) : null}
            </GlassPanel>
          ))
        )}
      </Sheet>

      {/* History domain picker */}
      <Sheet visible={historyPickerOpen} title="Which area?" animation="fade" onClose={() => setHistoryPickerOpen(false)}>
        {domains.map((domain) => (
          <PressScale
            key={domain.id}
            onPress={() => pickHistoryDomain(domain)}
            accessibilityRole="button"
            accessibilityLabel={getDomainLabel(domain)}
            style={styles.pickerRow}
          >
            <DomainIcon type={domain.domainType} size={icon.row} color={colors.accent} />
            <AppText variant="row" style={styles.flex} numberOfLines={1}>
              {getDomainLabel(domain)}
            </AppText>
            <ChevronRight size={icon.small} color={colors.textMuted} strokeWidth={icon.stroke} />
          </PressScale>
        ))}
      </Sheet>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.md,
    marginBottom: space.xxl,
  },
  headerText: {
    flex: 1,
    gap: space.xs,
  },
  change: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: touch.min,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 56,
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairline,
  },
  historyBtn: {
    marginTop: space.md,
    alignSelf: 'center',
  },
  pillRow: {
    gap: space.sm,
    paddingRight: space.gutter,
  },
  section: {
    marginTop: space.xxl,
    gap: space.md,
  },
  form: {
    marginTop: space.xxl,
    gap: space.xl,
  },
  notes: {
    minHeight: 96,
  },
  sheetLoading: {
    marginVertical: space.huge,
  },
  sheetEmpty: {
    marginVertical: space.huge,
  },
  historyItem: {
    gap: space.xs,
  },
  historyTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  historyFeel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 52,
  },
});

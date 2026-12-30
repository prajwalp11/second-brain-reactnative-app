import { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { X } from 'lucide-react-native';
import { getMetricsForDomain, createSessionLog } from '@/services/sessions';
import { updateTaskStatus } from '@/services/tasks';
import { MetricDefinitionResponse, FeelLabel, CreateSessionLogRequest } from '@/types/session';
import { AppText, FormScreen, GlassButton, GlassInput, IconButton } from '@/components/glass';
import { FeelPicker, MetricFields } from '@/components/log/SessionFields';
import { Rise } from '@/components/motion';
import { space } from '@/theme/tokens';
import { friendlyError } from '@/services/errors';

export default function LogModal() {
  const router = useRouter();
  const { domainId, sessionType: prefillSessionType, domainName, taskId } = useLocalSearchParams<{
    domainId: string;
    sessionType: string;
    domainName: string;
    taskId?: string;
  }>();

  const [metrics, setMetrics] = useState<MetricDefinitionResponse[]>([]);
  const [isLoadingMetrics, setIsLoadingMetrics] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Form state
  const [sessionType, setSessionType] = useState(prefillSessionType || '');
  const [durationMinutes, setDurationMinutes] = useState('');
  const [metricValues, setMetricValues] = useState<Record<string, string>>({});
  const [selectedFeel, setSelectedFeel] = useState<FeelLabel | null>(null);
  const [notes, setNotes] = useState('');

  // Load metrics for this domain
  useEffect(() => {
    async function loadMetrics() {
      try {
        const data = await getMetricsForDomain(domainId);
        setMetrics(data.sort((a, b) => a.displayOrder - b.displayOrder));
      } catch (error) {
        console.log('Failed to load metrics:', error);
      } finally {
        setIsLoadingMetrics(false);
      }
    }
    if (domainId) loadMetrics();
  }, [domainId]);

  // Clamp metric input to the metric's declared/inferred bounds as the user types,
  // so values can't exceed e.g. 100% (matches server-side clamping + the Log tab).
  const handleMetricChange = (metric: MetricDefinitionResponse, text: string) => {
    let next = text;
    const parsed = parseFloat(text);
    if (!isNaN(parsed)) {
      let clamped = parsed;
      if (metric.maxValue != null && clamped > metric.maxValue) clamped = metric.maxValue;
      if (metric.minValue != null && clamped < metric.minValue) clamped = metric.minValue;
      if (clamped !== parsed) next = String(clamped);
    }
    setMetricValues((prev) => ({ ...prev, [metric.metricKey]: next }));
  };

  const handleSave = async () => {
    if (!sessionType.trim()) {
      Alert.alert('What kind of session?', 'Add a short name for it.');
      return;
    }

    const dur = parseInt(durationMinutes, 10);
    if (!durationMinutes.trim() || isNaN(dur) || dur <= 0) {
      Alert.alert('How long was it?', 'Enter the duration in minutes.');
      return;
    }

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
      domainId,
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

      // If this log was started from a specific task (e.g. the Home card's Log button),
      // mark THAT task done — which advances the curriculum. Ad-hoc logs pass no taskId
      // and never complete a task.
      if (taskId) {
        try {
          await updateTaskStatus(taskId, 'DONE');
        } catch (e) {
          console.log('Failed to complete task after log:', e);
        }
      }

      if (response.newPrs && response.newPrs.length > 0) {
        const prLines = response.newPrs.map((pr) => {
          const delta = pr.delta != null ? ` (${pr.delta > 0 ? '+' : ''}${pr.delta}${pr.unit})` : '';
          return `${pr.label}: ${pr.value}${pr.unit}${delta}`;
        });
        Alert.alert('New personal record', prLines.join('\n'), [{ text: 'Nice', onPress: () => router.back() }]);
      } else {
        Alert.alert('Session saved', 'Your progress is up to date.', [{ text: 'OK', onPress: () => router.back() }]);
      }
    } catch (error: any) {
      Alert.alert('Could not save', friendlyError('log-modal:save', error, 'Something went wrong. Try again.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <FormScreen opaque>
      <Rise>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <AppText variant="display">Log a session</AppText>
            {domainName ? <AppText tone="secondary">{domainName}</AppText> : null}
          </View>
          <IconButton icon={X} accessibilityLabel="Close" onPress={() => router.back()} />
        </View>

        <View style={styles.form}>
          <GlassInput label="What kind?" placeholder="e.g. Push day, Easy run" value={sessionType} onChangeText={setSessionType} />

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
            label="Notes (optional)"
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
      </Rise>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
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
  form: {
    gap: space.xl,
  },
  notes: {
    minHeight: 96,
  },
});

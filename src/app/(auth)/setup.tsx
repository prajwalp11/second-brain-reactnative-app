import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CircleCheck } from 'lucide-react-native';
import { createDomain } from '@/services/domains';
import { DOMAIN_TYPES, SKILL_LEVELS, WEEKDAYS } from '@/constants/domains';
import { DomainType, SkillLevel } from '@/types/domain';
import { AppText, GlassButton, GlassChip, GlassInput, GlassPanel, Screen, StepProgress, scrollKeyboard } from '@/components/glass';
import { DomainIcon } from '@/components/icons';
import { ProgressRing, Rise } from '@/components/motion';
import { colors, icon, space } from '@/theme/tokens';
import { friendlyError } from '@/services/errors';

// Placeholder text for the optional specify input per domain
const SPECIFY_PLACEHOLDER: Partial<Record<DomainType, string>> = {
  LANGUAGE: 'e.g. Spanish, Japanese',
  GUITAR: 'e.g. Acoustic, Electric',
  READING: 'e.g. Fiction, Technical',
  SWIMMING: 'e.g. Freestyle, Backstroke',
  CUSTOM: 'e.g. Photography, Cooking',
  GYM: 'e.g. Powerlifting, Calisthenics',
  RUNNING: 'e.g. Marathon, Trail',
  CHESS: 'e.g. Blitz, Classical',
  NUTRITION: 'e.g. Keto, Meal prep',
  SLEEP: 'e.g. Insomnia recovery',
  MEDITATION: 'e.g. Mindfulness, Breathwork',
};

const labelFor = (type: DomainType) => DOMAIN_TYPES.find((dt) => dt.type === type)?.label || type;

export default function SetupScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [selectedDomains, setSelectedDomains] = useState<DomainType[]>([]);
  const [skillLevels, setSkillLevels] = useState<Record<string, SkillLevel>>({});
  const [customNames, setCustomNames] = useState<Record<string, string>>({});
  // Per-domain chosen training days (Set of 3-letter day values).
  const [schedules, setSchedules] = useState<Record<string, string[]>>({});
  const [isLoading, setIsLoading] = useState(false);
  // UI-only: how many domains have finished, for the progress screen. Does not affect the flow.
  const [createdCount, setCreatedCount] = useState(0);

  const toggleDomain = (type: DomainType) => {
    setSelectedDomains((prev) => {
      if (prev.includes(type)) {
        // Remove domain, its skill level, custom name, and schedule
        const { [type]: _skill, ...restSkills } = skillLevels;
        const { [type]: _name, ...restNames } = customNames;
        const { [type]: _sched, ...restScheds } = schedules;
        setSkillLevels(restSkills);
        setCustomNames(restNames);
        setSchedules(restScheds);
        return prev.filter((d) => d !== type);
      }
      return [...prev, type];
    });
  };

  const setSkillForDomain = (domain: DomainType, level: SkillLevel) => {
    setSkillLevels((prev) => ({ ...prev, [domain]: level }));
  };

  const setCustomNameForDomain = (domain: DomainType, name: string) => {
    setCustomNames((prev) => ({ ...prev, [domain]: name }));
  };

  // Toggle a training day for a domain, keeping the list in canonical Mon→Sun order.
  const toggleDayForDomain = (domain: DomainType, day: string) => {
    setSchedules((prev) => {
      const current = prev[domain] ?? [];
      const next = current.includes(day)
        ? current.filter((d) => d !== day)
        : [...current, day];
      const ordered = WEEKDAYS.map((w) => w.value).filter((v) => next.includes(v));
      return { ...prev, [domain]: ordered };
    });
  };

  const handleContinue = async () => {
    if (selectedDomains.length === 0) {
      Alert.alert('Pick something to track', 'Choose at least one area to continue.');
      return;
    }

    const missingSkill = selectedDomains.find((d) => !skillLevels[d]);
    if (missingSkill) {
      Alert.alert('Skill level needed', `Choose a skill level for ${labelFor(missingSkill)}.`);
      return;
    }

    // CUSTOM requires a name
    if (selectedDomains.includes('CUSTOM') && !customNames['CUSTOM']?.trim()) {
      Alert.alert('Name needed', 'Give your custom area a name.');
      return;
    }

    // Each domain needs at least one training day
    const missingSchedule = selectedDomains.find((d) => !(schedules[d]?.length));
    if (missingSchedule) {
      Alert.alert('Training days needed', `Pick at least one day for ${labelFor(missingSchedule)}.`);
      return;
    }

    setCreatedCount(0);
    setIsLoading(true);
    try {
      // Create domains sequentially so AI can avoid schedule conflicts
      for (const domainType of selectedDomains) {
        await createDomain({
          domainType,
          skillLevel: skillLevels[domainType],
          customName: customNames[domainType]?.trim() || undefined,
          weeklySchedule: (schedules[domainType] ?? []).join(','),
        });
        setCreatedCount((n) => n + 1);
      }
      router.replace('/(auth)/setup-review');
    } catch (error: any) {
      Alert.alert('Could not set things up', friendlyError('setup', error, 'Something went wrong. Try again in a moment.'));
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return <BuildingScreen domains={selectedDomains} customNames={customNames} done={createdCount} />;
  }

  const count = selectedDomains.length;

  return (
    <Screen>
      <KeyboardAvoidingView style={styles.flex} behavior={scrollKeyboard.avoidBehavior} enabled={scrollKeyboard.avoidEnabled}>
      <ScrollView
        {...scrollKeyboard.scrollProps}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + space.xl }]}
      >
        <Rise>
          <StepProgress step={2} total={3} />
          <View style={styles.header}>
            <AppText variant="display">What should we keep track of?</AppText>
            <AppText tone="secondary">Pick everything you do. We build the plan for each.</AppText>
          </View>

          <View style={styles.chipWrap}>
            {DOMAIN_TYPES.map((option) => {
              const isSelected = selectedDomains.includes(option.type);
              return (
                <GlassChip
                  key={option.type}
                  label={option.type === 'CUSTOM' ? 'Something else' : option.label}
                  selected={isSelected}
                  onPress={() => toggleDomain(option.type)}
                  leading={
                    <DomainIcon
                      type={option.type}
                      size={icon.small}
                      color={isSelected ? colors.accent : colors.textSecondary}
                    />
                  }
                />
              );
            })}
          </View>

          {selectedDomains.map((domainType) => (
            <GlassPanel key={domainType} style={styles.config}>
              <View style={styles.configTitle}>
                <DomainIcon type={domainType} color={colors.accent} />
                <AppText variant="rowMedium">{labelFor(domainType)}</AppText>
              </View>

              {/* Specify input — optional for all, required for CUSTOM */}
              <GlassInput
                label={domainType === 'CUSTOM' ? 'Name' : 'Anything specific? (optional)'}
                value={customNames[domainType] || ''}
                onChangeText={(text) => setCustomNameForDomain(domainType, text)}
                placeholder={SPECIFY_PLACEHOLDER[domainType] || 'Optional'}
              />

              <AppText variant="captionMedium" tone="secondary" style={styles.fieldLabel}>
                Skill level
              </AppText>
              <View style={styles.chipWrap}>
                {SKILL_LEVELS.map((level) => (
                  <GlassChip
                    key={level.value}
                    label={level.label}
                    selected={skillLevels[domainType] === level.value}
                    onPress={() => setSkillForDomain(domainType, level.value)}
                    showCheck={false}
                  />
                ))}
              </View>

              <AppText variant="captionMedium" tone="secondary" style={styles.fieldLabel}>
                Training days
              </AppText>
              <View style={styles.chipWrap}>
                {WEEKDAYS.map((day) => (
                  <GlassChip
                    key={day.value}
                    label={day.label}
                    selected={(schedules[domainType] ?? []).includes(day.value)}
                    onPress={() => toggleDayForDomain(domainType, day.value)}
                    showCheck={false}
                    style={styles.dayChip}
                  />
                ))}
              </View>
            </GlassPanel>
          ))}
        </Rise>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + space.lg }]}>
        <AppText tone="secondary">{count === 0 ? 'Nothing selected' : `${count} selected`}</AppText>
        <GlassButton label="Continue" onPress={handleContinue} disabled={count === 0} style={styles.cta} />
      </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

// ─── Building progress (UI only) ─────────────────────────────────────────────
// The server reports nothing until an area is fully built, so the ring creeps toward the end of the
// current area's share and never reaches it on its own; it jumps forward when the area really finishes.

/** Share of one area's slice the ring creeps to while waiting (never 100%: only real completion fills it). */
const CREEP_MAX = 0.9;
/** Time constant (s) of the ease-out creep: ~63% of CREEP_MAX after this long, ~90% after 2.3x. */
const CREEP_TAU_S = 35;
/** After this long on one area, add a reassuring note. */
const SLOW_AFTER_S = 45;
/** Never show an empty ring. */
const MIN_PROGRESS = 0.04;

function buildProgress(finished: number, total: number, elapsedS: number): number {
  if (finished >= total) return 1;
  const creep = CREEP_MAX * (1 - Math.exp(-elapsedS / CREEP_TAU_S));
  return Math.max((finished + creep) / total, MIN_PROGRESS);
}

/**
 * Seconds since `key` last changed, ticking once a second. Based on wall-clock time, so it stays
 * correct if the app is backgrounded and timers pause.
 */
function useElapsedSince(key: number): number {
  const [start, setStart] = useState(() => ({ key, at: Date.now() }));
  const [now, setNow] = useState(() => Date.now());
  // Restart in the same render the key changes. Resetting in an effect left one frame where the new
  // count was combined with the previous area's elapsed time, so the ring overshot and fell back.
  const restarted = start.key !== key;
  if (restarted) {
    const t = Date.now();
    setStart({ key, at: t });
    setNow(t);
  }
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return restarted ? 0 : Math.max(0, (now - start.at) / 1000);
}

/** "Setting things up" screen shown while domains are created. */
function BuildingScreen({
  domains,
  customNames,
  done,
}: {
  domains: DomainType[];
  customNames: Record<string, string>;
  done: number;
}) {
  const insets = useSafeAreaInsets();
  const total = Math.max(domains.length, 1);
  const finished = Math.min(done, total);
  const elapsed = useElapsedSince(finished); // seconds spent on the area being built now
  // The ring only ever moves forward, whatever the timing of re-renders.
  const shown = useRef(0);
  shown.current = Math.max(shown.current, buildProgress(finished, total, elapsed));
  const progress = shown.current;
  const label =
    finished >= total
      ? 'Done'
      : total === 1
        ? 'Building your plan'
        : finished === total - 1
          ? 'Almost there'
          : `${finished} of ${total} ready`;
  // Each area takes the server a minute or two; say so once the wait gets long, so it never looks stuck.
  const slow = elapsed >= SLOW_AFTER_S;

  return (
    <Screen>
      <View style={[styles.content, { paddingTop: insets.top + space.xl }]}>
        <Rise>
          <StepProgress step={3} total={3} />
          <View style={styles.header}>
            <AppText variant="display">Setting things up for you</AppText>
            <AppText tone="secondary">Plans, metrics and reminders, built around you.</AppText>
          </View>

          <View style={styles.ringWrap}>
            <ProgressRing progress={progress}>
              <AppText tone="secondary">{label}</AppText>
            </ProgressRing>
          </View>

          <View style={styles.steps}>
            {domains.map((d, i) => {
              const name = customNames[d]?.trim() || labelFor(d);
              const state = i < done ? 'done' : i === done ? 'active' : 'pending';
              return (
                <View key={d} style={styles.stepRow}>
                  <View style={styles.stepIcon}>
                    {state === 'done' ? (
                      <CircleCheck size={22} color={colors.accent} strokeWidth={icon.stroke} />
                    ) : state === 'active' ? (
                      <ActivityIndicator size="small" color={colors.accent} />
                    ) : (
                      <View style={styles.pendingDot} />
                    )}
                  </View>
                  <AppText tone={state === 'done' ? 'primary' : 'secondary'}>{`${name}: plan, metrics and goals`}</AppText>
                </View>
              );
            })}
          </View>

          <View style={styles.nothingToDo}>
            {slow ? (
              <AppText variant="caption" tone="secondary" style={styles.noteLine}>
                Still working. Each area takes a minute or two.
              </AppText>
            ) : null}
            <AppText variant="caption" tone="secondary" style={styles.noteLine}>
              There's nothing for you to do.
            </AppText>
          </View>
        </Rise>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    paddingHorizontal: space.gutter,
    paddingBottom: space.huge,
  },
  header: {
    gap: space.sm,
    marginTop: space.xxxl,
    marginBottom: space.xxl,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
  },
  config: {
    marginTop: space.xl,
    gap: space.md,
  },
  configTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    marginBottom: space.xs,
  },
  fieldLabel: {
    marginTop: space.sm,
  },
  dayChip: {
    minWidth: 52,
    alignItems: 'center',
    paddingHorizontal: space.md,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    paddingHorizontal: space.gutter,
    paddingTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairline,
  },
  cta: {
    flex: 1,
  },
  ringWrap: {
    alignItems: 'center',
    marginVertical: space.huge,
  },
  steps: {
    gap: space.xxl,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  stepIcon: {
    width: 24,
    alignItems: 'center',
  },
  pendingDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: colors.glassBorder,
  },
  nothingToDo: {
    marginTop: space.huge,
    gap: space.sm,
  },
  // A little more air than the 18pt caption default.
  noteLine: {
    lineHeight: 22,
  },
});

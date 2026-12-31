import { useState } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createDomains } from '@/services/domains';
import { markSetupStarted } from '@/services/setupProgress';
import { DOMAIN_TYPES, SKILL_LEVELS, WEEKDAYS } from '@/constants/domains';
import { DomainType, SkillLevel } from '@/types/domain';
import { AppText, GlassButton, GlassChip, GlassInput, GlassPanel, Screen, StepProgress, scrollKeyboard } from '@/components/glass';
import { DomainIcon } from '@/components/icons';
import { Rise } from '@/components/motion';
import { colors, icon, space } from '@/theme/tokens';
import { errorStatus, friendlyError } from '@/services/errors';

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

    setIsLoading(true);
    // Before sending: if the app is closed mid-request, reopening still resumes on the building screen.
    await markSetupStarted();
    try {
      // One quick request; the server builds the plans in the background, oldest first, so it can
      // still avoid schedule clashes. The building screen follows the progress.
      await createDomains(
        selectedDomains.map((domainType) => ({
          domainType,
          skillLevel: skillLevels[domainType],
          customName: customNames[domainType]?.trim() || undefined,
          weeklySchedule: (schedules[domainType] ?? []).join(','),
        })),
      );
      router.replace('/(auth)/setup-building');
    } catch (error: any) {
      // "Already exists" here means an earlier tap reached the server but its reply was lost:
      // the areas are already building, so follow them instead of showing an error.
      if (errorStatus(error) === 409) {
        router.replace('/(auth)/setup-building');
        return;
      }
      Alert.alert('Could not set things up', friendlyError('setup', error, 'Something went wrong. Try again in a moment.'));
    } finally {
      setIsLoading(false);
    }
  };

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
        <GlassButton label="Continue" onPress={handleContinue} loading={isLoading} disabled={count === 0 || isLoading} style={styles.cta} />
      </View>
      </KeyboardAvoidingView>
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
});

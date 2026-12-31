import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Sparkles, X } from 'lucide-react-native';
import { createDomains } from '@/services/domains';
import { DOMAIN_TYPES, SKILL_LEVELS, WEEKDAYS } from '@/constants/domains';
import { DomainType, SkillLevel } from '@/types/domain';
import { AppText, FormScreen, GlassButton, GlassChip, GlassInput, IconButton } from '@/components/glass';
import { DomainIcon } from '@/components/icons';
import { Rise } from '@/components/motion';
import { colors, icon, space } from '@/theme/tokens';
import { errorStatus, friendlyError } from '@/services/errors';

const PRESETS = DOMAIN_TYPES;

export default function AddDomainModal() {
  const router = useRouter();

  const [selectedType, setSelectedType] = useState<DomainType | null>(null);
  const [customName, setCustomName] = useState('');
  const [context, setContext] = useState('');
  const [skillLevel, setSkillLevel] = useState<SkillLevel | null>(null);
  const [scheduleDays, setScheduleDays] = useState<string[]>([]);
  const [isCreating, setIsCreating] = useState(false);

  const isCustom = selectedType === 'CUSTOM';
  const canCreate = selectedType && skillLevel && scheduleDays.length > 0 && (!isCustom || customName.trim());

  // Toggle a training day, keeping canonical Mon→Sun order.
  const toggleDay = (day: string) => {
    setScheduleDays((prev) => {
      const next = prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day];
      return WEEKDAYS.map((w) => w.value).filter((v) => next.includes(v));
    });
  };

  const handleCreate = async () => {
    if (!selectedType || !skillLevel) return;
    if (scheduleDays.length === 0) {
      Alert.alert('Training days needed', 'Pick at least one day.');
      return;
    }

    setIsCreating(true);
    try {
      // Saved at once; the server builds the plan in the background and the Domains tab shows progress.
      await createDomains([
        {
          domainType: selectedType,
          customName: isCustom ? customName.trim() : undefined,
          context: context.trim() || undefined,
          skillLevel,
          weeklySchedule: scheduleDays.join(','),
        },
      ]);
      Alert.alert('Setting it up', 'Your plan takes a minute or two. It will appear in your areas when it is ready.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (error: any) {
      Alert.alert(
        'Could not add this area',
        friendlyError(
          'add-domain',
          error,
          errorStatus(error) === 409 ? 'You already track this area.' : 'Something went wrong. Try again.',
        ),
      );
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <FormScreen opaque>
      <Rise>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <AppText variant="display">Add an area</AppText>
            <AppText tone="secondary">Pick what you want to track.</AppText>
          </View>
          <IconButton icon={X} accessibilityLabel="Close" onPress={() => router.back()} />
        </View>

        <View style={styles.chips}>
          {PRESETS.map((preset) => {
            const isSelected = selectedType === preset.type;
            return (
              <GlassChip
                key={preset.type}
                label={preset.type === 'CUSTOM' ? 'Something else' : preset.label}
                selected={isSelected}
                onPress={() => {
                  setSelectedType(preset.type as DomainType);
                  setCustomName('');
                }}
                leading={
                  <DomainIcon type={preset.type} size={icon.small} color={isSelected ? colors.accent : colors.textSecondary} />
                }
              />
            );
          })}
        </View>

        {selectedType && (
          <View style={styles.config}>
            {/* Custom name — only when the Custom button is selected */}
            {isCustom && (
              <GlassInput
                label="Name"
                placeholder="e.g. Knitting, Photography, Piano"
                value={customName}
                onChangeText={setCustomName}
                autoFocus
              />
            )}

            {/* Context — optional extra focus */}
            <View style={styles.field}>
              <GlassInput
                label="Anything specific? (optional)"
                placeholder="e.g. Spanish, conversational focus"
                value={context}
                onChangeText={setContext}
              />
              <AppText variant="caption" tone="muted">
                Helps us tailor the plan. Leave it blank for a general one.
              </AppText>
            </View>

            <View style={styles.field}>
              <AppText variant="captionMedium" tone="secondary">
                Skill level
              </AppText>
              <View style={styles.chips}>
                {SKILL_LEVELS.map((level) => (
                  <GlassChip
                    key={level.value}
                    label={level.label}
                    selected={skillLevel === level.value}
                    onPress={() => setSkillLevel(level.value as SkillLevel)}
                    showCheck={false}
                  />
                ))}
              </View>
            </View>

            <View style={styles.field}>
              <AppText variant="captionMedium" tone="secondary">
                Training days
              </AppText>
              <View style={styles.chips}>
                {WEEKDAYS.map((day) => (
                  <GlassChip
                    key={day.value}
                    label={day.label}
                    selected={scheduleDays.includes(day.value)}
                    onPress={() => toggleDay(day.value)}
                    showCheck={false}
                    style={styles.dayChip}
                  />
                ))}
              </View>
            </View>

            {skillLevel && (
              <View style={styles.note}>
                <Sparkles size={icon.small} color={colors.accent} strokeWidth={icon.stroke} />
                <AppText variant="caption" tone="secondary" style={styles.noteText}>
                  We build the plan, metrics, milestones and weekly tasks for your level.
                </AppText>
              </View>
            )}

            <GlassButton
              label="Add this area"
              onPress={handleCreate}
              loading={isCreating}
              disabled={!canCreate}
            />
          </View>
        )}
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
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
  },
  config: {
    marginTop: space.xxl,
    gap: space.xl,
  },
  field: {
    gap: space.sm,
  },
  dayChip: {
    minWidth: 52,
    alignItems: 'center',
    paddingHorizontal: space.md,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  noteText: {
    flex: 1,
  },
});

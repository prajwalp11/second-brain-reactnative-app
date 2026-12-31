import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react-native';
import { getDomains } from '@/services/domains';
import { DomainResponse } from '@/types/domain';
import { DOMAIN_TYPES } from '@/constants/domains';
import { AppText, GlassButton, GlassPanel, IconButton, Screen } from '@/components/glass';
import { DomainIcon } from '@/components/icons';
import { Rise } from '@/components/motion';
import { colors, icon, radii, space } from '@/theme/tokens';

export default function SetupReviewScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [domains, setDomains] = useState<DomainResponse[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadDomains();
  }, []);

  const loadDomains = async () => {
    try {
      const result = await getDomains();
      // Hide areas removed during setup (e.g. one skipped after a failed build).
      setDomains(result.filter((d) => d.status !== 'ARCHIVED'));
    } catch (error) {
      router.replace('/(tabs)');
    } finally {
      setIsLoading(false);
    }
  };

  const getDomainLabel = (domain: DomainResponse) => {
    const baseLabel = DOMAIN_TYPES.find((d) => d.type === domain.domainType)?.label || domain.domainType;
    if (domain.customName) {
      if (domain.domainType === 'CUSTOM') {
        return domain.customName;
      }
      return `${baseLabel}: ${domain.customName}`;
    }
    return baseLabel;
  };

  const goNext = () => {
    if (currentIndex < domains.length - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  const goPrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const handleDone = () => {
    router.replace('/(tabs)');
  };

  if (isLoading) {
    return (
      <Screen style={styles.center}>
        <ActivityIndicator size="large" color={colors.accent} />
        <AppText tone="secondary" style={styles.loadingText}>
          Loading your plan
        </AppText>
      </Screen>
    );
  }

  if (domains.length === 0) {
    router.replace('/(tabs)');
    return null;
  }

  const domain = domains[currentIndex];
  const skill = domain.skillLevel ? domain.skillLevel.charAt(0) + domain.skillLevel.slice(1).toLowerCase() : '';

  return (
    <Screen>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + space.xl }]}
      >
        <Rise>
          <AppText variant="caption" tone="muted">
            {`${currentIndex + 1} of ${domains.length}`}
          </AppText>
          <AppText variant="display" style={styles.title}>
            Your plan is ready
          </AppText>

          <View style={styles.domainHead}>
            <GlassPanel padded={false} radius={radii.tile} style={styles.iconTile}>
              <DomainIcon type={domain.domainType} size={28} color={colors.accent} />
            </GlassPanel>
            <View style={styles.domainTitle}>
              <AppText variant="title">{getDomainLabel(domain)}</AppText>
              {skill ? <AppText tone="secondary">{skill}</AppText> : null}
            </View>
          </View>

          {domain.planDescription ? (
            <GlassPanel strong style={styles.block}>
              <AppText variant="captionMedium" tone="secondary">
                Plan
              </AppText>
              <AppText>{domain.planDescription}</AppText>
            </GlassPanel>
          ) : null}

          {domain.weeklySchedule ? (
            <View style={styles.block}>
              <AppText variant="captionMedium" tone="secondary">
                Training days
              </AppText>
              <View style={styles.days}>
                {domain.weeklySchedule.split(',').map((day, index) => {
                  // Normalize to short 3-letter day names
                  const trimmed = day.trim();
                  const short = trimmed.length > 3 ? trimmed.substring(0, 3) : trimmed;
                  return (
                    <View key={index} style={styles.dayTag}>
                      <AppText variant="captionMedium">{short}</AppText>
                    </View>
                  );
                })}
              </View>
            </View>
          ) : null}
        </Rise>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + space.lg }]}>
        {domains.length > 1 ? (
          <View style={styles.navRow}>
            <IconButton icon={ChevronLeft} accessibilityLabel="Previous" onPress={goPrev} disabled={currentIndex === 0} />
            <View style={styles.dots}>
              {domains.map((_, i) => (
                <View key={i} style={[styles.dot, i === currentIndex && styles.dotActive]} />
              ))}
            </View>
            <IconButton
              icon={ChevronRight}
              accessibilityLabel="Next"
              onPress={goNext}
              disabled={currentIndex === domains.length - 1}
            />
          </View>
        ) : null}

        <View style={styles.tip}>
          <Sparkles size={icon.small} color={colors.accent} strokeWidth={icon.stroke} />
          <AppText variant="caption" tone="secondary" style={styles.tipText}>
            Change your plan, days or tasks any time from AI chat.
          </AppText>
        </View>

        <GlassButton label="Go to home" onPress={handleDone} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: space.lg,
  },
  content: {
    paddingHorizontal: space.gutter,
    paddingBottom: space.xxl,
  },
  title: {
    marginTop: space.sm,
    marginBottom: space.xxxl,
  },
  domainHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    marginBottom: space.xxl,
  },
  iconTile: {
    width: 60,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  domainTitle: {
    flex: 1,
    gap: space.xs,
  },
  block: {
    gap: space.sm,
    marginBottom: space.xxl,
  },
  days: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
  },
  dayTag: {
    minWidth: 52,
    paddingVertical: space.md,
    paddingHorizontal: space.md,
    borderRadius: radii.chip,
    backgroundColor: colors.glassSelected,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.accent,
    alignItems: 'center',
  },
  footer: {
    paddingHorizontal: space.gutter,
    paddingTop: space.lg,
    gap: space.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairline,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dots: {
    flexDirection: 'row',
    gap: space.sm,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.glassBorder,
  },
  dotActive: {
    width: 18,
    backgroundColor: colors.accent,
  },
  tip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  tipText: {
    flex: 1,
  },
});

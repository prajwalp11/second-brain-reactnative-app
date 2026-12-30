import { ReactNode } from 'react';
import { KeyboardAvoidingView, RefreshControl, ScrollView, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { Screen } from './Screen';
import { scrollKeyboard } from './keyboard';
import { AppText } from './AppText';
import { PressScale } from '@/components/motion/PressScale';
import { colors, icon, layout, space, touch } from '@/theme/tokens';

interface TabScreenProps {
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  contentStyle?: StyleProp<ViewStyle>;
  /** Screen has inputs: keep the focused field above the keyboard (see keyboard.ts). */
  avoidKeyboard?: boolean;
}

/** Scrolling tab screen: safe-area top, screen gutter, and bottom clearance for the floating tab bar. */
export function TabScreen({ children, refreshing, onRefresh, contentStyle, avoidKeyboard }: TabScreenProps) {
  const insets = useSafeAreaInsets();
  return (
    <Screen>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={scrollKeyboard.avoidBehavior}
        enabled={!!avoidKeyboard && scrollKeyboard.avoidEnabled}
      >
      <ScrollView
        showsVerticalScrollIndicator={false}
        {...(avoidKeyboard ? scrollKeyboard.scrollProps : { keyboardShouldPersistTaps: 'handled' as const })}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.lg, paddingBottom: layout.tabBarClearance + insets.bottom },
          contentStyle,
        ]}
        refreshControl={
          onRefresh ? (
            <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.accent} colors={[colors.accent]} />
          ) : undefined
        }
      >
        {children}
      </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

interface SectionHeaderProps {
  title: string;
  /** Makes the header a toggle with a chevron. */
  expanded?: boolean;
  onToggle?: () => void;
  right?: ReactNode;
}

/** Quiet section title. Sentence case, no eyebrow labels. Optionally collapsible. */
export function SectionHeader({ title, expanded, onToggle, right }: SectionHeaderProps) {
  const content = (
    <View style={styles.headerRow}>
      <AppText variant="heading">{title}</AppText>
      {onToggle ? (
        expanded ? (
          <ChevronUp size={icon.small} color={colors.textSecondary} strokeWidth={icon.stroke} />
        ) : (
          <ChevronDown size={icon.small} color={colors.textSecondary} strokeWidth={icon.stroke} />
        )
      ) : (
        right
      )}
    </View>
  );
  if (!onToggle) return content;
  return (
    <PressScale
      onPress={onToggle}
      haptic={false}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ expanded }}
    >
      {content}
    </PressScale>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  content: {
    paddingHorizontal: space.gutter,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: touch.min,
  },
});

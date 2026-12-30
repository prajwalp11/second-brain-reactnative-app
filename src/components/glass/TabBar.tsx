import { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CirclePlus, House, LayoutGrid, LucideIcon, Sparkles, TrendingUp } from 'lucide-react-native';
import { PressScale } from '@/components/motion/PressScale';
import { colors, icon, radii, space, type } from '@/theme/tokens';

/** Props expo-router passes to a custom tab bar (derived so it tracks the installed version). */
type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

/** Icon per tab route name. Routes not listed are hidden from the bar. */
const TAB_ICONS: Record<string, LucideIcon> = {
  index: House,
  domains: LayoutGrid,
  log: CirclePlus,
  progress: TrendingUp,
  ai: Sparkles,
};

/**
 * Floating glass tab bar. Plain translucency (no blur) so it is identical on iOS and Android.
 * Active tab full opacity, inactive muted. Press handling mirrors expo-router's default bar.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab }: TabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, space.md) }]}>
      <View style={styles.bar}>
        {state.routes.map((route, index) => {
          const Glyph = TAB_ICONS[route.name];
          if (!Glyph) return null;

          const { options } = descriptors[route.key];
          const label = typeof options.title === 'string' ? options.title : route.name;
          const focused = state.index === index;
          const tint = focused ? colors.text : colors.textMuted;

          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };

          return (
            <PressScale
              key={route.key}
              onPress={onPress}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected: focused }}
              style={styles.item}
            >
              <View style={[styles.iconWrap, focused && styles.iconWrapActive]}>
                <Glyph size={icon.tab} color={tint} strokeWidth={icon.stroke} />
              </View>
              <Text style={[styles.label, { color: tint }]} numberOfLines={1}>
                {label}
              </Text>
            </PressScale>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: space.lg,
  },
  bar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: space.sm,
    paddingHorizontal: space.xs,
    borderRadius: radii.tabBar,
    backgroundColor: colors.tabBarFill,
    // One even border all round. A separate top highlight strip read as a hard line on the bar.
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassBorder,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    minHeight: 52,
    justifyContent: 'center',
    gap: 2,
  },
  iconWrap: {
    width: 44,
    height: 30,
    borderRadius: radii.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: colors.glassSelected,
  },
  label: {
    ...type.micro,
  },
});

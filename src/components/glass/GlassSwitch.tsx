import { memo, useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { colors, motion, radii } from '@/theme/tokens';

const TRACK_W = 48;
const TRACK_H = 28;
const THUMB = 22;
const PAD = (TRACK_H - THUMB) / 2;
const TRAVEL = TRACK_W - THUMB - PAD * 2;

interface GlassSwitchProps {
  value: boolean;
  onValueChange: (next: boolean) => void;
  accessibilityLabel: string;
  disabled?: boolean;
}

/**
 * On/off toggle with the same fixed size on iOS and Android, so it lines up with row text everywhere.
 * Only the thumb moves (transform); the track swaps colour.
 */
export const GlassSwitch = memo(function GlassSwitch({ value, onValueChange, accessibilityLabel, disabled }: GlassSwitchProps) {
  const reduceMotion = useReducedMotion();
  const x = useSharedValue(value ? TRAVEL : 0);

  useEffect(() => {
    x.value = reduceMotion ? (value ? TRAVEL : 0) : withTiming(value ? TRAVEL : 0, { duration: 180, easing: motion.ease });
  }, [value, reduceMotion]);

  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onValueChange(!value);
      }}
      disabled={disabled}
      hitSlop={10}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={accessibilityLabel}
      style={[styles.track, value ? styles.trackOn : styles.trackOff, disabled && styles.disabled]}
    >
      <Animated.View style={[styles.thumb, value ? styles.thumbOn : styles.thumbOff, thumbStyle]} />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  track: {
    width: TRACK_W,
    height: TRACK_H,
    borderRadius: radii.round,
    padding: PAD,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
  },
  trackOn: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  trackOff: {
    backgroundColor: colors.glassFillStrong,
    borderColor: colors.glassBorder,
  },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: radii.round,
  },
  thumbOn: {
    backgroundColor: colors.onAccent,
  },
  thumbOff: {
    backgroundColor: colors.textSecondary,
  },
  disabled: {
    opacity: 0.4,
  },
});

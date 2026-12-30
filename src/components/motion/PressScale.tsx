import { ReactNode } from 'react';
import { GestureResponderEvent, Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { motion } from '@/theme/tokens';

interface PressScaleProps extends Omit<PressableProps, 'style' | 'children'> {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Fire a light haptic on press-in. On by default. */
  haptic?: boolean;
}

/**
 * Press feedback: scales to 0.97 with a spring and fires a light haptic.
 * Animates transform only. Skips the scale when the user prefers reduced motion.
 */
export function PressScale({ children, style, haptic = true, onPressIn, onPressOut, disabled, ...rest }: PressScaleProps) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handleIn = (e: GestureResponderEvent) => {
    if (!reduceMotion) scale.value = withSpring(motion.pressScale, motion.spring);
    if (haptic && !disabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPressIn?.(e);
  };

  const handleOut = (e: GestureResponderEvent) => {
    scale.value = withSpring(1, motion.spring);
    onPressOut?.(e);
  };

  return (
    <Pressable onPressIn={handleIn} onPressOut={handleOut} disabled={disabled} {...rest}>
      <Animated.View style={[style, animated]}>{children}</Animated.View>
    </Pressable>
  );
}

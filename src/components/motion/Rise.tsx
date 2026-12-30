import { ReactNode, useEffect } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { motion } from '@/theme/tokens';

interface RiseProps {
  children: ReactNode;
  /** Position in a staggered sequence (0, 1, 2...). */
  index?: number;
  /** Extra delay in ms on top of the stagger. */
  delay?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Entrance: rises 14px and fades in. Use for a screen's first appearance only.
 * With reduced motion it renders in place, fully visible.
 */
export function Rise({ children, index = 0, delay = 0, style }: RiseProps) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) return;
    progress.value = withDelay(
      delay + index * motion.stagger,
      withTiming(1, { duration: motion.riseDuration, easing: motion.ease }),
    );
  }, []);

  const animated = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * motion.riseDistance }],
  }));

  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

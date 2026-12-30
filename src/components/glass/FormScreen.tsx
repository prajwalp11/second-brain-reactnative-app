import { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Screen } from './Screen';
import { scrollKeyboard } from './keyboard';
import { space } from '@/theme/tokens';

interface FormScreenProps {
  children: ReactNode;
  /** Vertically centre the content when it is shorter than the screen. */
  centered?: boolean;
  /** See Screen.opaque: true for screens pushed over another screen. */
  opaque?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
}

/** Screen for forms: keyboard avoidance, safe-area padding and the screen gutter. */
export function FormScreen({ children, centered = false, opaque = false, contentStyle }: FormScreenProps) {
  const insets = useSafeAreaInsets();

  return (
    <Screen opaque={opaque}>
      <KeyboardAvoidingView style={styles.flex} behavior={scrollKeyboard.avoidBehavior} enabled={scrollKeyboard.avoidEnabled}>
        <ScrollView
          {...scrollKeyboard.scrollProps}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.content,
            { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.xxl },
            centered && styles.centered,
            contentStyle,
          ]}
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    paddingHorizontal: space.gutter,
  },
  centered: {
    justifyContent: 'center',
  },
});

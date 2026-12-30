import { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { pinnedKeyboardBehavior } from './keyboard';
import { colors, radii, space } from '@/theme/tokens';

interface SheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Wrap children in a ScrollView (lists). Off for short forms. */
  scroll?: boolean;
  animation?: 'slide' | 'fade';
  /** Lift the sheet above the keyboard (forms inside the sheet). */
  avoidKeyboard?: boolean;
}

/** Bottom sheet over a dim scrim. Tapping the scrim or the close button dismisses it. */
export function Sheet({ visible, title, onClose, children, scroll = true, animation = 'slide', avoidKeyboard = false }: SheetProps) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType={animation} transparent statusBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.root}
        enabled={avoidKeyboard}
        behavior={pinnedKeyboardBehavior}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + space.lg }]}>
          <View style={styles.header}>
            <AppText variant="heading" style={styles.title} numberOfLines={1}>
              {title}
            </AppText>
            <IconButton icon={X} accessibilityLabel="Close" onPress={onClose} />
          </View>
          {scroll ? (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
              {children}
            </ScrollView>
          ) : (
            <View style={styles.body}>{children}</View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: colors.scrim,
  },
  sheet: {
    maxHeight: '82%',
    backgroundColor: colors.bgMid,
    borderTopLeftRadius: radii.panel,
    borderTopRightRadius: radii.panel,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: colors.glassBorder,
    borderTopColor: colors.glassTopEdge,
    paddingTop: space.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.xxl,
    paddingBottom: space.sm,
  },
  title: {
    flex: 1,
  },
  body: {
    paddingHorizontal: space.xxl,
    paddingBottom: space.sm,
    gap: space.md,
  },
});

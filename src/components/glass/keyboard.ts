import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/**
 * Keyboard handling shared by every scrolling screen with inputs.
 *
 * - iOS: the ScrollView adjusts its own insets and scrolls the focused field above the keyboard
 *   (`automaticallyAdjustKeyboardInsets`). A KeyboardAvoidingView on top would double the space.
 * - Android: the app is edge-to-edge, so the window no longer resizes for the keyboard.
 *   A KeyboardAvoidingView with `padding` shrinks the scroll area by the keyboard overlap, and the
 *   focused EditText then scrolls itself into view. Overlap-based, so it is a no-op on devices that
 *   still resize the window.
 */
export const scrollKeyboard = {
  avoidBehavior: Platform.OS === 'android' ? ('padding' as const) : undefined,
  avoidEnabled: Platform.OS === 'android',
  scrollProps: {
    automaticallyAdjustKeyboardInsets: Platform.OS === 'ios',
    keyboardShouldPersistTaps: 'handled' as const,
    keyboardDismissMode: (Platform.OS === 'ios' ? 'interactive' : 'on-drag') as 'interactive' | 'on-drag',
  },
};

/** For layouts pinned to the keyboard (chat composer, bottom sheets): pad on both platforms. */
export const pinnedKeyboardBehavior = 'padding' as const;

/** True while the software keyboard is on screen. */
export function useKeyboardVisible(): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvt, () => setVisible(true));
    const hide = Keyboard.addListener(hideEvt, () => setVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return visible;
}

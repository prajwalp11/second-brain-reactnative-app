import { ReactNode } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { AuroraBackground } from './AuroraBackground';

interface ScreenProps {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /**
   * Draw a private backdrop. Use for screens presented OVER another screen (modals, pushed cards):
   * the native stack keeps the screen underneath mounted, so a transparent pushed screen would show
   * it through. Base screens leave this off and use the root aurora.
   */
  opaque?: boolean;
}

/** Root container for a screen. Transparent by default; the aurora is mounted once at the app root. */
export function Screen({ children, style, opaque = false }: ScreenProps) {
  return (
    <View style={[styles.root, style]}>
      {opaque ? <AuroraBackground /> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: 'transparent',
  },
});

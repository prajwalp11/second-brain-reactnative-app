import { ComponentRef, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { AppText } from './AppText';
import { colors, radii, space } from '@/theme/tokens';

interface CodeInputProps {
  value: string;
  /** Receives digits only, capped at `length`. */
  onChangeText: (value: string) => void;
  length?: number;
  autoFocus?: boolean;
}

/**
 * One-time-code entry rendered as glass cells. A single hidden TextInput holds the value, so
 * paste and SMS/email autofill keep working; tapping any cell focuses it.
 */
export function CodeInput({ value, onChangeText, length = 6, autoFocus = false }: CodeInputProps) {
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  const activeIndex = Math.min(value.length, length - 1);

  return (
    <Pressable onPress={() => inputRef.current?.focus()} accessibilityLabel="Verification code" accessibilityHint="Enter the code from your email">
      <View style={styles.row}>
        {Array.from({ length }, (_, i) => {
          const isActive = focused && i === activeIndex;
          return (
            <View key={i} style={[styles.cell, isActive && styles.cellActive, !!value[i] && styles.cellFilled]}>
              <AppText variant="title">{value[i] ?? ''}</AppText>
            </View>
          );
        })}
      </View>
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={(t) => onChangeText(t.replace(/[^0-9]/g, '').slice(0, length))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={length}
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        autoFocus={autoFocus}
        caretHidden
        style={styles.hidden}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  cell: {
    flex: 1,
    aspectRatio: 0.82,
    maxHeight: 64,
    borderRadius: radii.input - 4,
    backgroundColor: colors.glassFill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellFilled: {
    backgroundColor: colors.glassFillStrong,
  },
  cellActive: {
    borderColor: colors.accent,
    borderWidth: 1,
  },
  hidden: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
  },
});

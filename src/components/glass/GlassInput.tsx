import { ComponentRef, forwardRef, ReactNode, useState } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { colors, icon, radii, space, type } from '@/theme/tokens';

interface GlassInputProps extends TextInputProps {
  label?: string;
  /** Leading icon element. */
  leading?: ReactNode;
  error?: string;
  /** Shows a show/hide toggle and masks the value. */
  secure?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
}

export const GlassInput = forwardRef<ComponentRef<typeof TextInput>, GlassInputProps>(function GlassInput(
  { label, leading, error, secure = false, containerStyle, style, onFocus, onBlur, ...rest },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(secure);

  return (
    <View style={containerStyle}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View
        style={[
          styles.field,
          focused && styles.fieldFocused,
          !!error && styles.fieldError,
        ]}
      >
        {leading}
        <TextInput
          ref={ref}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.accent}
          secureTextEntry={hidden}
          underlineColorAndroid="transparent"
          style={[styles.input, rest.multiline && styles.inputMultiline, style]}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...rest}
        />
        {secure ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
          >
            {hidden ? (
              <Eye size={icon.small} color={colors.textSecondary} strokeWidth={icon.stroke} />
            ) : (
              <EyeOff size={icon.small} color={colors.textSecondary} strokeWidth={icon.stroke} />
            )}
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
});

const styles = StyleSheet.create({
  label: {
    ...type.captionMedium,
    color: colors.textSecondary,
    marginBottom: space.sm,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 54,
    paddingHorizontal: space.lg,
    borderRadius: radii.input,
    backgroundColor: colors.glassFill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassBorder,
  },
  fieldFocused: {
    borderColor: colors.accent,
    backgroundColor: colors.glassFillStrong,
  },
  fieldError: {
    borderColor: colors.danger,
  },
  // No lineHeight on TextInput: on Android it clips glyphs and offsets the caret. Font padding off
  // so Sora's tall ascenders sit inside the field.
  input: {
    fontFamily: type.body.fontFamily,
    fontSize: type.body.fontSize,
    flex: 1,
    color: colors.text,
    paddingVertical: space.md,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  inputMultiline: {
    textAlignVertical: 'top',
    paddingTop: space.md,
  },
  error: {
    ...type.caption,
    color: colors.danger,
    marginTop: space.sm,
  },
});

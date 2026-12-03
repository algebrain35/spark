import { useState } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { Brand, MinTouch, Radius, Space, Type } from '@/constants/theme';

type Props = TextInputProps & {
  label: string;
  error?: string | null;
  /** Small grey text under the box, e.g. "Only your age is shown." Hidden while there's an error. */
  hint?: string;
};

export function TextField({ label, error, hint, style, onFocus, onBlur, ...inputProps }: Props) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={Brand.placeholder}
        selectionColor={Brand.pink}
        accessibilityLabel={label}
        {...inputProps}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[styles.input, focused && styles.inputFocused, error ? styles.inputError : null, style]}
      />
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Space.s },
  label: { ...Type.footnote, fontWeight: '600', color: Brand.textMuted },
  input: {
    ...Type.body,
    minHeight: MinTouch + 8,
    backgroundColor: Brand.surface,
    borderRadius: Radius.control,
    borderWidth: 1,
    borderColor: Brand.controlBorder,
    paddingHorizontal: Space.l,
    paddingVertical: Space.m,
    color: Brand.text,
  },
  inputFocused: { borderColor: Brand.text },
  inputError: { borderColor: Brand.error },
  hint: { ...Type.footnote, color: Brand.textMuted },
  error: { ...Type.footnote, color: Brand.error },
});

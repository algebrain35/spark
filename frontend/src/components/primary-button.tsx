import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { Brand, MinTouch, Radius, Type } from '@/constants/theme';

type Props = {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  /** "secondary" is a dark button for less important actions, like Sign Out. */
  variant?: 'primary' | 'secondary';
};

export function PrimaryButton({ title, onPress, loading = false, disabled = false, variant = 'primary' }: Props) {
  const secondary = variant === 'secondary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.secondary,
        // Feedback the moment a finger lands: a slight shrink and a darker fill.
        pressed && styles.pressed,
        pressed && (secondary ? styles.secondaryPressed : styles.primaryPressed),
        (loading || disabled) && styles.faded,
      ]}>
      {loading ? <ActivityIndicator color={Brand.text} /> : <Text style={styles.text}>{title}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: MinTouch + 10,
    borderRadius: Radius.pill,
    backgroundColor: Brand.pink,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  secondary: { backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  pressed: { transform: [{ scale: 0.97 }] },
  primaryPressed: { backgroundColor: Brand.pinkPressed },
  secondaryPressed: { backgroundColor: Brand.surfaceRaised },
  faded: { opacity: 0.4 },
  text: { ...Type.headline, color: Brand.text },
});

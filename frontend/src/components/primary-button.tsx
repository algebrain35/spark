import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

type Props = {
  title: string;
  onPress: () => void;
  loading?: boolean;
};

export function PrimaryButton({ title, onPress, loading = false }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={loading}
      style={({ pressed }) => [styles.button, pressed && styles.pressed, loading && styles.loading]}>
      {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.text}>{title}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: '#FF4D6D',
    borderRadius: 999,
    paddingVertical: 16,
    alignItems: 'center',
  },
  pressed: { backgroundColor: '#E63E5C' },
  loading: { opacity: 0.7 },
  text: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});

import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Brand, Radius, Space, Type } from '@/constants/theme';

type SwipeActionsProps = {
  onLike: () => void;
  onPass: () => void;
};

export default function SwipeActions({ onLike, onPass }: SwipeActionsProps) {
  return (
    <View style={styles.container}>
      <Pressable
        style={[styles.button, styles.passButton]}
        onPress={onPass}
        accessibilityRole="button"
        accessibilityLabel="Pass on profile"
      >
        <Text style={styles.buttonText}>✕ Pass</Text>
      </Pressable>

      <Pressable
        style={[styles.button, styles.likeButton]}
        onPress={onLike}
        accessibilityRole="button"
        accessibilityLabel="Like profile"
      >
        <Text style={styles.buttonText}>♥ Like</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    gap: Space.l,
    marginTop: Space.xl,
  },
  button: {
    flex: 1,
    minHeight: 52,
    borderRadius: Radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  passButton: {
    backgroundColor: Brand.surfaceRaised,
    borderWidth: 1,
    borderColor: Brand.controlBorder,
  },
  likeButton: {
    backgroundColor: Brand.pink,
  },
  buttonText: {
    ...Type.headline,
    color: Brand.text,
  },
});
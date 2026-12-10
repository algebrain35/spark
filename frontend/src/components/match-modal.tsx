// "It's a Match!" popup, shown by the swipe deck when a like makes a match.
// Built with Modal rather than Alert.alert, because Alert does nothing in the web preview.
import { Image } from 'expo-image';
import { Modal, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/components/primary-button';
import { Brand, Radius, Space, Type } from '@/constants/theme';

const PLACEHOLDER = require('@/assets/images/profile-placeholder.png');

type Props = {
  /** The person you matched with; null hides the popup. */
  match: { name: string; photo: string | null } | null;
  myPhoto: string | null;
  onMessage: () => void;
  onClose: () => void;
};

export function MatchModal({ match, myPhoto, onMessage, onClose }: Props) {
  return (
    <Modal visible={match !== null} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card} accessibilityViewIsModal>
          <Text style={styles.title} accessibilityRole="header">
            It's a Match!
          </Text>
          <Text style={styles.detail}>You and {match?.name} liked each other.</Text>

          <View style={styles.photos} importantForAccessibility="no-hide-descendants">
            <Image source={myPhoto ? { uri: myPhoto } : PLACEHOLDER} style={[styles.photo, styles.left]} contentFit="cover" />
            <Image
              source={match?.photo ? { uri: match.photo } : PLACEHOLDER}
              style={[styles.photo, styles.right]}
              contentFit="cover"
            />
          </View>

          <View style={styles.buttons}>
            <PrimaryButton title="Send a message" onPress={onMessage} />
            <PrimaryButton title="Keep discovering" variant="secondary" onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Space.xxl,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: Brand.surface,
    borderRadius: Radius.card,
    padding: Space.xxl,
    alignItems: 'center',
    gap: Space.m,
  },
  title: { ...Type.largeTitle, color: Brand.pink, textAlign: 'center' },
  detail: { ...Type.callout, color: Brand.textMuted, textAlign: 'center' },
  photos: { flexDirection: 'row', justifyContent: 'center', marginVertical: Space.l },
  photo: {
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 3,
    borderColor: Brand.surface,
    backgroundColor: Brand.surfaceRaised,
  },
  left: { transform: [{ rotate: '-6deg' }], marginRight: -18 },
  right: { transform: [{ rotate: '6deg' }] },
  buttons: { alignSelf: 'stretch', gap: Space.m },
});

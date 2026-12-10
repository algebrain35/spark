// Photo picker: up to 6 photos, and the first one is the main photo.
// Tap an empty box to add photos; tap a photo to remove it or make it the main one.
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/components/primary-button';
import { SetupScreen } from '@/components/setup-screen';
import { Brand, MinTouch, Radius, Space, Type } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { MAX_PHOTOS, syncPhotos } from '@/lib/photos';

type Props = {
  buttonTitle: string;
  step?: { current: number; total: number };
  onSaved: () => void;
};

export function PhotosForm({ buttonTitle, step, onSaved }: Props) {
  const auth = useAuth();
  // The server's photos are the saved ones. If it has none, show any photos kept only on
  // this phone from before the server could store them; saving uploads them.
  const serverPhotos = auth.profile?.photos ?? [];
  const [photos, setPhotos] = useState<string[]>(serverPhotos.length > 0 ? serverPhotos : auth.photos);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function addPhotos() {
    setError(null);
    const spaceLeft = MAX_PHOTOS - photos.length;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: spaceLeft > 1,
      selectionLimit: spaceLeft,
      quality: 0.8,
    });
    if (result.canceled) return;
    const picked = result.assets.map((asset) => asset.uri);
    setPhotos((current) => [...current, ...picked].slice(0, MAX_PHOTOS));
  }

  function removePhoto(index: number) {
    setPhotos((current) => current.filter((_, i) => i !== index));
  }

  function makeMain(index: number) {
    setPhotos((current) => [current[index], ...current.filter((_, i) => i !== index)]);
  }

  function photoOptions(index: number) {
    // Pop-up menus aren't available in the web preview, so there a tap just removes it.
    if (Platform.OS === 'web') return removePhoto(index);
    Alert.alert('Photo', undefined, [
      ...(index > 0 ? [{ text: 'Make main photo', onPress: () => makeMain(index) }] : []),
      { text: 'Remove', style: 'destructive' as const, onPress: () => removePhoto(index) },
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  }

  async function handleSave() {
    if (photos.length === 0) {
      setError('Add at least one photo to continue.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      auth.setProfile(await syncPhotos(photos));
      await auth.setPhotos([]); // the server's photos are the source of truth now
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your photos. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  const boxes = Array.from({ length: MAX_PHOTOS }, (_, i) => photos[i] ?? null);

  return (
    <SetupScreen
      step={step}
      title="Add your photos"
      subtitle="Add at least 1 photo. Your first photo is the one people see first."
      footer={
        <PrimaryButton title={buttonTitle} onPress={handleSave} loading={loading} disabled={photos.length === 0} />
      }>
      <View style={styles.grid}>
        {boxes.map((uri, index) =>
          uri ? (
            <Pressable
              key={`${uri}-${index}`}
              style={({ pressed }) => [styles.box, pressed && styles.pressed]}
              onPress={() => photoOptions(index)}
              accessibilityLabel={index === 0 ? 'Main photo' : `Photo ${index + 1}`}>
              <Image source={{ uri }} style={styles.photo} contentFit="cover" />
              <View style={styles.photoOutline} pointerEvents="none" />
              {index === 0 ? (
                <View style={styles.mainBadge}>
                  <Text style={styles.mainBadgeText}>Main</Text>
                </View>
              ) : null}
            </Pressable>
          ) : (
            <Pressable
              key={`empty-${index}`}
              style={({ pressed }) => [styles.box, styles.emptyBox, pressed && styles.pressed]}
              onPress={addPhotos}
              accessibilityRole="button"
              accessibilityLabel="Add a photo">
              <View style={styles.plusCircle}>
                <Text style={styles.plus}>+</Text>
              </View>
            </Pressable>
          ),
        )}
      </View>
      <Text style={styles.hint}>
        {Platform.OS === 'web'
          ? 'Tap a photo to remove it.'
          : 'Tap a photo to remove it or make it your main photo.'}
      </Text>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </SetupScreen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: Space.m },
  box: { width: '31.5%', aspectRatio: 3 / 4, borderRadius: Radius.photo, overflow: 'hidden' },
  // A thin, faint white edge so photos don't bleed into the dark background.
  photoOutline: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: Radius.photo,
    borderWidth: 1,
    borderColor: Brand.photoOutline,
  },
  emptyBox: {
    backgroundColor: Brand.surface,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Brand.controlBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { transform: [{ scale: 0.97 }] },
  plusCircle: {
    width: MinTouch,
    height: MinTouch,
    borderRadius: MinTouch / 2,
    backgroundColor: Brand.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plus: { ...Type.title3, fontWeight: '500', color: Brand.text, lineHeight: 26 },
  photo: { width: '100%', height: '100%' },
  mainBadge: {
    position: 'absolute',
    left: Space.s,
    bottom: Space.s,
    backgroundColor: Brand.pink,
    borderRadius: Radius.pill,
    paddingHorizontal: Space.s,
    paddingVertical: 2,
  },
  mainBadgeText: { ...Type.caption, fontWeight: '700', color: Brand.text },
  hint: { ...Type.footnote, color: Brand.textMuted },
  error: { ...Type.subheadline, color: Brand.error, textAlign: 'center' },
});
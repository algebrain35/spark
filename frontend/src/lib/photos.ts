// Profile photos chosen on this phone.
//
// The backend has no photo upload endpoint yet, so for now the chosen photos are
// remembered on the device. When upload exists, send them to the server in
// PhotosForm's save step; nothing else needs to change.
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export const MAX_PHOTOS = 6; // the backend allows positions 0-5

// Each photo gets its own small entry, because secure storage limits value sizes.
const key = (userId: string, slot: number) => `spark_photo_${userId}_${slot}`;

async function read(k: string) {
  if (Platform.OS === 'web') return localStorage.getItem(k);
  return SecureStore.getItemAsync(k);
}

async function write(k: string, value: string | null) {
  if (Platform.OS === 'web') {
    if (value) localStorage.setItem(k, value);
    else localStorage.removeItem(k);
  } else if (value) {
    await SecureStore.setItemAsync(k, value);
  } else {
    await SecureStore.deleteItemAsync(k);
  }
}

export async function loadPhotos(userId: string): Promise<string[]> {
  const photos: string[] = [];
  for (let slot = 0; slot < MAX_PHOTOS; slot++) {
    const uri = await read(key(userId, slot));
    if (uri) photos.push(uri);
  }
  return photos;
}

export async function savePhotos(userId: string, photos: string[]) {
  for (let slot = 0; slot < MAX_PHOTOS; slot++) {
    await write(key(userId, slot), photos[slot] ?? null);
  }
}

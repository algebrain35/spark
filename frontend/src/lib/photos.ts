// Profile photos.
//
// The server stores each user's photos (uploadPhoto, removePhoto and reorderPhotos in
// api.ts), and syncPhotos below makes the server match what PhotosForm shows.
// loadPhotos and savePhotos remember photos on this phone; they are kept so photos
// chosen here before the server could store them still show up and get uploaded.
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import * as api from '@/lib/api';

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

/**
 * Makes the server's photos match `desired`: the list shown on screen, in order.
 * Photos already on the server are kept, removed ones are deleted, newly picked ones
 * are uploaded, and the order is fixed last. It always starts from what the server
 * has right now, so it is safe to run again after a failure.
 */
export async function syncPhotos(desired: string[]): Promise<api.Profile> {
  let profile = await api.getMyProfile();
  if (!profile) throw new api.ApiError(409, 'Create your profile first');

  // 1. Delete the server photos the user removed. Going from the last slot down
  //    means the slots we haven't looked at yet don't shift.
  for (let slot = profile.photos.length - 1; slot >= 0; slot--) {
    if (!desired.includes(profile.photos[slot])) profile = await api.removePhoto(slot);
  }

  // 2. Upload the newly picked photos. Each one lands in the next free slot.
  const serverUrl = new Map<string, string>(); // shown on screen -> its address on the server
  for (const url of profile.photos) serverUrl.set(url, url);
  for (const uri of desired) {
    if (serverUrl.has(uri)) continue;
    profile = await api.uploadPhoto(uri);
    serverUrl.set(uri, profile.photos[profile.photos.length - 1]);
  }

  // 3. Put them in the order the user chose. order[i] is the current slot of the i-th photo.
  const onServer = profile.photos;
  const order = desired.map((uri) => onServer.indexOf(serverUrl.get(uri) as string));
  if (order.some((slot, i) => slot !== i)) profile = await api.reorderPhotos(order);
  return profile;
}
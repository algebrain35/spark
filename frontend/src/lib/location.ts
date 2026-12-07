// Reads the phone's location and sends it to the backend (PUT /profiles/me/location).
// The project spec says to send it when the app opens, at most every 15 minutes.
import * as Localization from 'expo-localization';
import * as Location from 'expo-location';

import { saveLocation } from '@/lib/api';

export const LOCATION_REFRESH_MS = 15 * 60 * 1000;

export class LocationPermissionDenied extends Error {
  constructor(public canAskAgain: boolean) {
    super('Location permission was not given.');
  }
}

/** Ask for permission if needed, read the position, and send it to the backend. */
export async function shareLocation(askPermission: boolean) {
  const permission = askPermission
    ? await Location.requestForegroundPermissionsAsync()
    : await Location.getForegroundPermissionsAsync();
  if (!permission.granted) throw new LocationPermissionDenied(permission.canAskAgain);

  // A recent saved position is good enough for "people near me", and much faster.
  const position =
    (await Location.getLastKnownPositionAsync({ maxAge: LOCATION_REFRESH_MS })) ??
    (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));

  const timezone = Localization.getCalendars()[0]?.timeZone ?? 'UTC';
  await saveLocation(position.coords.latitude, position.coords.longitude, timezone);
}

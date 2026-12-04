// Small taps you feel on the phone, used only at meaningful moments:
// picking an option, changing a number, and finishing setup. Nothing happens on the web.
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const supported = Platform.OS === 'ios' || Platform.OS === 'android';

/** A light tick when a choice changes. */
export function selectionTap() {
  if (supported) Haptics.selectionAsync().catch(() => {});
}

/** A "done" pulse when something important succeeds. */
export function successTap() {
  if (supported) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

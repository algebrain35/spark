// Calls to the Spark backend.
// The server address comes from EXPO_PUBLIC_API_URL in frontend/.env.
// With EXPO_PUBLIC_DEMO=1 the app uses the pretend server in demo-server.ts instead.
import { Platform } from 'react-native';

import { DEMO_MODE, demoRequest } from '@/lib/demo-server';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000';

export type AuthResult = { token: string; user_id: string };

export type Gender = 'woman' | 'man' | 'nonbinary';

export const GENDERS: { value: Gender; label: string }[] = [
  { value: 'woman', label: 'Woman' },
  { value: 'man', label: 'Man' },
  { value: 'nonbinary', label: 'Non-binary' },
];

export type Preferences = {
  min_age: number;
  max_age: number;
  max_distance_km: number;
  show_genders: Gender[];
};

export type Profile = {
  user_id: string;
  name: string;
  birth_date: string; // YYYY-MM-DD
  age: number;
  gender: Gender;
  bio: string;
  photos: string[];
  has_location: boolean;
  preferences: Preferences;
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

// Set by AuthProvider after sign-in, so every request below is signed in.
let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

// FastAPI sends errors as {"detail": "..."} or {"detail": [{"msg": "..."}]}.
function errorMessage(data: unknown): string {
  const detail = (data as { detail?: unknown } | null)?.detail;
  if (typeof detail === 'string') return detail;

  if (
  detail &&
  typeof detail === 'object' &&
  'message' in detail &&
  typeof detail.message === 'string'
) {
  return detail.message;
}
  if (Array.isArray(detail) && detail[0]?.msg) {
    return String(detail[0].msg).replace('Value error, ', '');
  }
  return 'Something went wrong. Please try again.';
}

async function request<T>(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  body?: object,
): Promise<T> {
  if (DEMO_MODE) {
    try {
      return (await demoRequest(method, path, body)) as T;
    } catch (e) {
      const status = (e as { status?: number }).status ?? 500;
      throw new ApiError(status, e instanceof Error ? e.message : 'Demo error');
    }
  }

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection.");
  }

  if (response.status === 204) return undefined as T; // success with no body
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, errorMessage(data));
  return data as T;
}

// ---- Accounts ----

export function signUp(email: string, password: string) {
  return request<AuthResult>('POST', '/auth/signup', { email, password });
}

export function signIn(email: string, password: string) {
  return request<AuthResult>('POST', '/auth/signin', { email, password });
}

// ---- Profile ----

/** The signed-in user's profile, or null if they haven't made one yet. */
export async function getMyProfile(): Promise<Profile | null> {
  try {
    return await request<Profile>('GET', '/profiles/me');
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

export function saveProfile(details: { name: string; birth_date: string; gender: Gender; bio: string }) {
  return request<Profile>('PUT', '/profiles/me', details);
}

export function savePreferences(preferences: Preferences) {
  return request<Profile>('PUT', '/profiles/me/preferences', preferences);
}

export function saveLocation(latitude: number, longitude: number, timezone: string) {
  return request<void>('PUT', '/profiles/me/location', { latitude, longitude, timezone });
}

// ---- Photos ----
// The server keeps up to 6 photos per user. A photo is identified by its slot (0-5),
// and slot 0 is the main photo. Every call returns the updated profile.

/** Upload one picked photo. The server puts it in the first free slot. */
export async function uploadPhoto(uri: string): Promise<Profile> {
  if (DEMO_MODE) return request<Profile>('POST', '/profiles/me/photos', { uri });

  const form = new FormData();
  if (Platform.OS === 'web') {
    // On the web the picker gives a blob: address, so fetch the actual file first.
    const blob = await (await fetch(uri)).blob();
    form.append('file', blob, 'photo.jpg');
  } else {
    form.append('file', { uri, name: 'photo.jpg', type: 'image/jpeg' } as unknown as Blob);
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}/profiles/me/photos`, {
      method: 'POST',
      // No Content-Type here: fetch adds it, together with the boundary the server needs.
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      body: form,
    });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection.");
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, errorMessage(data));
  return data as Profile;
}

/** Delete the photo in a slot; the photos after it move up one slot. */
export function removePhoto(slot: number) {
  return request<Profile>('DELETE', `/profiles/me/photos/${slot}`);
}

/** order lists the current slots in their new order, e.g. [2, 0, 1]. */
export function reorderPhotos(order: number[]) {
  return request<Profile>('PUT', '/profiles/me/photos/order', { order });
}

// ---- Discovery ----

export type DiscoveryCard = {
  user_id: string;
  name: string;
  age: number;
  bio: string;
  distance: string;
  photos: string[];
  super_liked_you: boolean;
};

export function getDiscoveryDeck(excludedIds: string[] = []) {
  const query = excludedIds
    .map(id => `excluded_ids=${encodeURIComponent(id)}`)
    .join('&');

  const path = `/discovery/deck${query ? `?${query}` : ''}`;

  return request<{ cards: DiscoveryCard[] }>('GET', path);
}

// ---- Swipes ----

export type SwipeDirection = 'like' | 'pass' | 'super_like';

export type SwipeResult = {
  matched: boolean;
  match: {
    match_id: string;
    user_id: string;
    created_at: string;
  } | null;
};

export function recordSwipe(targetId: string, direction: SwipeDirection) {
  return request<SwipeResult>('POST', '/swipes', {
    target_id: targetId,
    direction,
  });
}

// ---- Matches ----
export type Match = {
  match_id: string;
  user_id: string; // the other person
  name: string | null;
  photo: string | null; // their first photo
  created_at: string;
};
export function getMatches() {
  return request<Match[]>('GET', '/matches');
}


// ---- Safety ----
// Block and unmatch both end the chat for both people; the other person's open chat
// gets a chat_closed frame. Reports are kept for review.
export const REPORT_REASONS = ['spam', 'harassment', 'fake profile', 'inappropriate message', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export function unmatch(matchId: string) {
  return request<void>('POST', `/matches/${matchId}/unmatch`);
}

export function blockUser(userId: string) {
  return request<void>('POST', '/blocks', { user_id: userId });
}

export function reportUser(userId: string, reason: ReportReason, details = '') {
  return request<{ report_id: string }>('POST', '/reports', { user_id: userId, reason, details });
}

// ---- Chat ----

export type ChatMessage = { id: string; sender_id: string; body: string; read_at: string | null };

/**
 * A match's messages, oldest first. With no cursor: the newest 100.
 * `before` loads older messages when scrolling up; `after` catches up after a reconnect.
 */
export function getMessages(matchId: string, cursor: { before?: string; after?: string } = {}) {
  const query = cursor.before ? `?before=${cursor.before}` : cursor.after ? `?after=${cursor.after}` : '';
  return request<ChatMessage[]>('GET', `/matches/${matchId}/messages${query}`);
}

/** Address of the live chat connection, signed in as the current user. */
export function chatSocketUrl() {
  return `${API_URL.replace(/^http/, 'ws')}/ws?token=${encodeURIComponent(authToken ?? '')}`;
}

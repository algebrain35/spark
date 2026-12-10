// Demo mode: a pretend backend that lives inside the app, for designing and
// testing screens without running the real server.
//
// Turn it on by putting EXPO_PUBLIC_DEMO=1 in frontend/.env. It accepts any email
// and password (8+ characters), and keeps the profile only on this device.
// It follows the same rules as the real backend's /auth and /profiles endpoints.
import type { AuthResult, Gender, Preferences, Profile } from '@/lib/api';

export const DEMO_MODE = process.env.EXPO_PUBLIC_DEMO === '1';

const STORAGE_KEY = 'spark_demo_profile';

type StoredProfile = Omit<Profile, 'age' | 'photos'>;

let saved: StoredProfile | null = null;

function load(): StoredProfile | null {
  if (saved) return saved;
  try {
    const text = globalThis.localStorage?.getItem(STORAGE_KEY);
    saved = text ? JSON.parse(text) : null;
  } catch {
    saved = null; // phones have no localStorage: the demo profile lasts until the app closes
  }
  return saved;
}

function store(profile: StoredProfile) {
  saved = profile;
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {}
}

function ageOn(birthDate: string) {
  const [y, m, d] = birthDate.split('-').map(Number);
  const now = new Date();
  const hadBirthday = now.getMonth() + 1 > m || (now.getMonth() + 1 === m && now.getDate() >= d);
  return now.getFullYear() - y - (hadBirthday ? 0 : 1);
}

// The demo profile's photos: just the picked addresses, kept on this device.
const PHOTOS_KEY = 'spark_demo_photos';
let demoPhotos: string[] | null = null;

function getDemoPhotos(): string[] {
  if (demoPhotos) return demoPhotos;
  let loaded: string[] = [];
  try {
    const text = globalThis.localStorage?.getItem(PHOTOS_KEY);
    if (text) loaded = JSON.parse(text);
  } catch {}
  demoPhotos = loaded;
  return loaded;
}

function setDemoPhotos(list: string[]) {
  demoPhotos = list;
  try {
    globalThis.localStorage?.setItem(PHOTOS_KEY, JSON.stringify(list));
  } catch {}
}

function withAge(p: StoredProfile): Profile {
  return { ...p, age: ageOn(p.birth_date), photos: getDemoPhotos() };
}

class DemoError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Answers a request the way the real backend would. */
export async function demoRequest(method: string, path: string, body: any = {}): Promise<unknown> {
  await new Promise((resolve) => setTimeout(resolve, 300)); // feel like a real network call

  if (path === '/auth/signup' || path === '/auth/signin') {
    if (path === '/auth/signup' && String(body.password ?? '').length < 8) {
      throw new DemoError(422, 'String should have at least 8 characters');
    }
    const result: AuthResult = { token: 'demo-token', user_id: 'demo-user' };
    return result;
  }

  const profile = load();

  if (path === '/profiles/me' && method === 'GET') {
    if (!profile) throw new DemoError(404, 'No profile yet');
    return withAge(profile);
  }

  if (path === '/profiles/me' && method === 'PUT') {
    const next: StoredProfile = {
      user_id: 'demo-user',
      has_location: profile?.has_location ?? false,
      preferences: profile?.preferences ?? {
        min_age: 18,
        max_age: 99,
        max_distance_km: 50,
        show_genders: ['woman', 'man', 'nonbinary'] as Gender[],
      },
      name: body.name,
      birth_date: body.birth_date,
      gender: body.gender,
      bio: body.bio,
    };
    store(next);
    return withAge(next);
  }

  if (!profile) throw new DemoError(409, 'Create your profile first');

  if (path === '/profiles/me/preferences') {
    store({ ...profile, preferences: body as Preferences });
    return withAge(load()!);
  }

  if (path === '/profiles/me/location') {
    store({ ...profile, has_location: true });
    return undefined;
  }

  // Photos follow the same rules as the real backend: up to 6, identified by slot.
  if (path === '/profiles/me/photos' && method === 'POST') {
    const list = getDemoPhotos();
    if (list.length >= 6) throw new DemoError(409, 'You can have at most 6 photos');
    setDemoPhotos([...list, String(body.uri)]);
    return withAge(profile);
  }

  if (path === '/profiles/me/photos/order' && method === 'PUT') {
    const list = getDemoPhotos();
    const order: number[] = body.order ?? [];
    const everySlotOnce =
      [...order].sort((a, b) => a - b).join() === list.map((_, slot) => slot).join();
    if (!everySlotOnce) throw new DemoError(422, 'List every current photo slot exactly once');
    setDemoPhotos(order.map((slot) => list[slot]));
    return withAge(profile);
  }

  const removeMatch = path.match(/^\/profiles\/me\/photos\/(\d+)$/);
  if (removeMatch && method === 'DELETE') {
    const slot = Number(removeMatch[1]);
    const list = getDemoPhotos();
    if (slot > 5) throw new DemoError(422, 'Input should be less than or equal to 5');
    if (slot >= list.length) throw new DemoError(404, 'No photo in that slot');
    setDemoPhotos(list.filter((_, i) => i !== slot));
    return withAge(profile);
  }

  throw new DemoError(404, 'Not available in demo mode');
}
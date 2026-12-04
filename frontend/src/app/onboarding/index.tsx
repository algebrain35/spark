// Start of onboarding: jump to the first step that isn't done yet,
// so someone who closed the app halfway picks up where they left off.
import { Redirect } from 'expo-router';

import { useAuth } from '@/lib/auth';

export default function OnboardingStart() {
  const { profile, photos } = useAuth();

  if (!profile) return <Redirect href="/onboarding/about" />;
  if (photos.length === 0 && profile.photos.length === 0) return <Redirect href="/onboarding/photos" />;
  return <Redirect href="/onboarding/location" />;
}

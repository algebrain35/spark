import { router } from 'expo-router';

import { ProfileForm } from '@/components/forms/profile-form';

export default function OnboardingAbout() {
  return (
    <ProfileForm
      step={{ current: 1, total: 4 }}
      buttonTitle="Continue"
      onSaved={() => router.push('/onboarding/photos')}
    />
  );
}

import { router } from 'expo-router';

import { PhotosForm } from '@/components/forms/photos-form';

export default function OnboardingPhotos() {
  return (
    <PhotosForm
      step={{ current: 2, total: 4 }}
      buttonTitle="Continue"
      onSaved={() => router.push('/onboarding/preferences')}
    />
  );
}

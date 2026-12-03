import { router } from 'expo-router';

import { PreferencesForm } from '@/components/forms/preferences-form';

export default function OnboardingPreferences() {
  return (
    <PreferencesForm
      step={{ current: 3, total: 4 }}
      buttonTitle="Continue"
      onSaved={() => router.push('/onboarding/location')}
    />
  );
}

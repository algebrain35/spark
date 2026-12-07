import { router } from 'expo-router';

import { PreferencesForm } from '@/components/forms/preferences-form';

export default function EditPreferences() {
  return <PreferencesForm buttonTitle="Save" onSaved={() => router.back()} />;
}

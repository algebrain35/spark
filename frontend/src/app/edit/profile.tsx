import { router } from 'expo-router';

import { ProfileForm } from '@/components/forms/profile-form';

export default function EditProfile() {
  return <ProfileForm buttonTitle="Save" onSaved={() => router.back()} />;
}

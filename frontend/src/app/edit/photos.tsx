import { router } from 'expo-router';

import { PhotosForm } from '@/components/forms/photos-form';

export default function EditPhotos() {
  return <PhotosForm buttonTitle="Save" onSaved={() => router.back()} />;
}

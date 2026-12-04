// Setup for new accounts: about you -> photos -> preferences -> location.
// When the last step is done, the root layout switches to the tabs by itself.
import { Stack } from 'expo-router';

export default function OnboardingLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}

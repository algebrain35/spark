// Last onboarding step. Once the location is saved, setup is complete and the
// root layout switches to the tabs by itself.
import { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/components/primary-button';
import { SetupScreen } from '@/components/setup-screen';
import { Brand, Space, Type } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { successTap } from '@/lib/haptics';
import { LocationPermissionDenied, shareLocation } from '@/lib/location';

export default function OnboardingLocation() {
  const { reloadProfile } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleShare() {
    setError(null);
    setLoading(true);
    try {
      await shareLocation(true);
      successTap(); // setup is complete
      await reloadProfile();
    } catch (e) {
      if (e instanceof LocationPermissionDenied) {
        setBlocked(!e.canAskAgain);
        setError(
          e.canAskAgain
            ? 'Spark needs your location to show you people nearby.'
            : 'Location is turned off for Spark. Turn it on in Settings to continue.',
        );
      } else {
        setError(e instanceof Error ? e.message : 'Could not get your location.');
      }
      setLoading(false);
    }
  }

  return (
    <SetupScreen
      step={{ current: 4, total: 4 }}
      title="Find people near you"
      subtitle="Spark uses your location to show people within your distance. Others only see how far away you are, never where you are."
      footer={
        <View style={styles.footer}>
          <PrimaryButton title="Share My Location" onPress={handleShare} loading={loading} />
          {blocked ? (
            <PrimaryButton title="Open Settings" variant="secondary" onPress={() => Linking.openSettings()} />
          ) : null}
        </View>
      }>
      <View style={styles.circle} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text style={styles.pin}>📍</Text>
      </View>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </SetupScreen>
  );
}

const styles = StyleSheet.create({
  footer: { gap: Space.m },
  circle: {
    width: 170,
    height: 170,
    borderRadius: 85,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Brand.pinkSoft,
    borderWidth: 1,
    borderColor: Brand.pink,
    marginVertical: Space.xxl,
  },
  pin: { fontSize: 60 },
  error: { ...Type.subheadline, color: Brand.error, textAlign: 'center' },
});

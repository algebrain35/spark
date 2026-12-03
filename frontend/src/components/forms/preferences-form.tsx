// Who the user wants to see: genders, age range and distance.
// Saves with PUT /profiles/me/preferences.
import { useState } from 'react';
import { Text } from 'react-native';

import { NumberStepper } from '@/components/number-stepper';
import { OptionPills } from '@/components/option-pills';
import { PrimaryButton } from '@/components/primary-button';
import { SetupScreen } from '@/components/setup-screen';
import { Brand, Space, Type } from '@/constants/theme';
import { GENDERS, savePreferences, type Gender } from '@/lib/api';
import { useAuth } from '@/lib/auth';

const sectionLabel = { ...Type.footnote, fontWeight: '600', color: Brand.textMuted, marginTop: Space.s } as const;

type Props = {
  buttonTitle: string;
  step?: { current: number; total: number };
  onSaved: () => void;
};

export function PreferencesForm({ buttonTitle, step, onSaved }: Props) {
  const { profile, setProfile } = useAuth();
  const saved = profile?.preferences;
  const [genders, setGenders] = useState<Gender[]>(saved?.show_genders ?? GENDERS.map((g) => g.value));
  const [minAge, setMinAge] = useState(saved?.min_age ?? 18);
  const [maxAge, setMaxAge] = useState(saved?.max_age ?? 99);
  const [distance, setDistance] = useState(saved?.max_distance_km ?? 50);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function toggleGender(gender: Gender) {
    setGenders((current) =>
      current.includes(gender) ? current.filter((g) => g !== gender) : [...current, gender],
    );
  }

  async function handleSave() {
    if (genders.length === 0) {
      setError('Choose at least one.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      setProfile(
        await savePreferences({ show_genders: genders, min_age: minAge, max_age: maxAge, max_distance_km: distance }),
      );
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your preferences.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SetupScreen
      step={step}
      title="Who do you want to meet?"
      subtitle="This decides who shows up when you swipe."
      footer={<PrimaryButton title={buttonTitle} onPress={handleSave} loading={loading} />}>
      <OptionPills label="Show me" options={GENDERS} selected={genders} onToggle={toggleGender} error={error} />

      {/* Same limits as the backend: ages 18-99, and the minimum can't be above the maximum. */}
      <Text style={sectionLabel}>Age range</Text>
      <NumberStepper label="From" value={minAge} min={18} max={maxAge} onChange={setMinAge} />
      <NumberStepper label="To" value={maxAge} min={minAge} max={99} onChange={setMaxAge} />

      <Text style={sectionLabel}>Distance</Text>
      <NumberStepper label="Up to" value={distance} min={5} max={500} step={5} unit="km" onChange={setDistance} />
    </SetupScreen>
  );
}

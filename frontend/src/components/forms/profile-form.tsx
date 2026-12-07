// "About you": name, birthday, gender and bio. Saves with PUT /profiles/me.
import { useState } from 'react';
import { Text } from 'react-native';

import { OptionPills } from '@/components/option-pills';
import { PrimaryButton } from '@/components/primary-button';
import { SetupScreen } from '@/components/setup-screen';
import { TextField } from '@/components/text-field';
import { Brand, Type } from '@/constants/theme';
import { GENDERS, saveProfile, type Gender } from '@/lib/api';
import { useAuth } from '@/lib/auth';

const BIO_MAX = 500; // same limit as the backend

/** Adds the dashes while typing: 19990415 -> 1999-04-15 */
function formatBirthday(text: string) {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 4) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;
}

/** Returns an error message, or null if it's a real date and the person is 18+. */
function checkBirthday(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return 'Enter your birthday as YYYY-MM-DD.';

  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getMonth() !== month - 1 || date.getDate() !== day || year < 1900) {
    return 'Check the date: use YYYY-MM-DD, e.g. 2001-04-15.';
  }

  const today = new Date();
  const hadBirthdayThisYear =
    today.getMonth() > month - 1 || (today.getMonth() === month - 1 && today.getDate() >= day);
  const age = today.getFullYear() - year - (hadBirthdayThisYear ? 0 : 1);
  if (age < 0) return 'That date is in the future.';
  if (age < 18) return 'You must be at least 18 to use Spark.';
  return null;
}

type Props = {
  buttonTitle: string;
  step?: { current: number; total: number };
  onSaved: () => void;
};

export function ProfileForm({ buttonTitle, step, onSaved }: Props) {
  const { profile, setProfile } = useAuth();
  const [name, setName] = useState(profile?.name ?? '');
  const [birthday, setBirthday] = useState(profile?.birth_date ?? '');
  const [gender, setGender] = useState<Gender | null>(profile?.gender ?? null);
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [showErrors, setShowErrors] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const nameError = name.trim() ? null : 'Enter your first name.';
  const birthdayError = checkBirthday(birthday);
  const genderError = gender ? null : 'Choose one.';

  async function handleSave() {
    setShowErrors(true);
    if (nameError || birthdayError || !gender) return;

    setError(null);
    setLoading(true);
    try {
      const saved = await saveProfile({ name: name.trim(), birth_date: birthday, gender, bio: bio.trim() });
      setProfile(saved);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your profile.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SetupScreen
      step={step}
      title="About you"
      subtitle="This is what people see on your profile."
      footer={<PrimaryButton title={buttonTitle} onPress={handleSave} loading={loading} />}>
      <TextField
        label="First name"
        value={name}
        onChangeText={setName}
        placeholder="Your first name"
        autoCapitalize="words"
        autoComplete="given-name"
        maxLength={50}
        error={showErrors ? nameError : null}
      />
      <TextField
        label="Birthday"
        value={birthday}
        onChangeText={(text) => setBirthday(formatBirthday(text))}
        placeholder="YYYY-MM-DD"
        keyboardType="number-pad"
        maxLength={10}
        hint="Only your age is shown, never your birthday."
        error={showErrors ? birthdayError : null}
      />
      <OptionPills
        label="I am a"
        options={GENDERS}
        selected={gender ? [gender] : []}
        onToggle={setGender}
        error={showErrors ? genderError : null}
      />
      <TextField
        label={`Bio (optional) · ${bio.length}/${BIO_MAX}`}
        value={bio}
        onChangeText={setBio}
        placeholder="A few words about yourself"
        multiline
        maxLength={BIO_MAX}
        style={{ minHeight: 110, textAlignVertical: 'top' }}
      />
      {error ? (
        <Text style={{ ...Type.subheadline, color: Brand.error, textAlign: 'center' }} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </SetupScreen>
  );
}

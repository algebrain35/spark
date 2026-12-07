// A row of rounded options the user taps to select, e.g. Woman / Man / Non-binary.
// Works for pick-one or pick-many: the screen decides what tapping does.
// A selected option turns white and gets a ✓, so the state never relies on colour alone.
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand, MinTouch, Radius, Space, Type } from '@/constants/theme';
import { selectionTap } from '@/lib/haptics';

type Props<T extends string> = {
  label: string;
  options: { value: T; label: string }[];
  selected: T[];
  onToggle: (value: T) => void;
  error?: string | null;
};

export function OptionPills<T extends string>({ label, options, selected, onToggle, error }: Props<T>) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        {options.map((option) => {
          const isOn = selected.includes(option.value);
          return (
            <Pressable
              key={option.value}
              accessibilityRole="checkbox"
              accessibilityLabel={option.label}
              accessibilityState={{ checked: isOn }}
              onPress={() => {
                selectionTap();
                onToggle(option.value);
              }}
              style={({ pressed }) => [styles.pill, isOn && styles.pillOn, pressed && styles.pressed]}>
              <Text style={[styles.pillText, isOn && styles.pillTextOn]}>
                {isOn ? '✓ ' : ''}
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Space.m },
  label: { ...Type.footnote, fontWeight: '600', color: Brand.textMuted },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Space.s },
  pill: {
    minHeight: MinTouch,
    justifyContent: 'center',
    paddingHorizontal: Space.l + 2,
    borderRadius: Radius.pill,
    backgroundColor: Brand.surface,
    borderWidth: 1,
    borderColor: Brand.controlBorder,
  },
  pillOn: { backgroundColor: Brand.text, borderColor: Brand.text },
  pressed: { transform: [{ scale: 0.96 }] },
  pillText: { ...Type.subheadline, fontWeight: '600', color: Brand.text },
  pillTextOn: { color: Brand.background },
  error: { ...Type.footnote, color: Brand.error },
});

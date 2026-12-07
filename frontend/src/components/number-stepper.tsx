// A number with − and + buttons, e.g. "From  − 21 +".
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand, MinTouch, Space, Type } from '@/constants/theme';
import { selectionTap } from '@/lib/haptics';

type Props = {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
};

const INSET = Space.xs + 2; // gap between the − / + circles and the edge of the row

export function NumberStepper({ label, value, min, max, step = 1, unit, onChange }: Props) {
  function change(amount: number) {
    const next = Math.min(max, Math.max(min, value + amount));
    if (next !== value) {
      selectionTap();
      onChange(next);
    }
  }

  return (
    <View
      style={styles.row}
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value, text: `${value}${unit ? ` ${unit}` : ''}` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => change(e.nativeEvent.actionName === 'increment' ? step : -step)}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.controls}>
        <StepButton symbol="−" name={`Decrease ${label}`} disabled={value <= min} onPress={() => change(-step)} />
        <Text style={styles.value}>
          {value}
          {unit ? ` ${unit}` : ''}
        </Text>
        <StepButton symbol="+" name={`Increase ${label}`} disabled={value >= max} onPress={() => change(step)} />
      </View>
    </View>
  );
}

function StepButton(props: { symbol: string; name: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.name}
      accessibilityState={{ disabled: props.disabled }}
      disabled={props.disabled}
      onPress={props.onPress}
      style={({ pressed }) => [styles.button, pressed && styles.buttonPressed, props.disabled && styles.buttonDisabled]}>
      <Text style={styles.buttonText}>{props.symbol}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Brand.surface,
    // Concentric corners: the circle's radius plus the gap around it.
    borderRadius: MinTouch / 2 + INSET,
    paddingLeft: Space.l + 2,
    paddingRight: INSET,
    paddingVertical: INSET,
  },
  label: { ...Type.body, color: Brand.text },
  controls: { flexDirection: 'row', alignItems: 'center', gap: Space.s },
  // Fixed-width digits, so the number doesn't jiggle as it changes.
  value: { ...Type.headline, minWidth: 72, textAlign: 'center', color: Brand.text, fontVariant: ['tabular-nums'] },
  button: {
    width: MinTouch,
    height: MinTouch,
    borderRadius: MinTouch / 2,
    backgroundColor: Brand.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPressed: { backgroundColor: Brand.pink, transform: [{ scale: 0.94 }] },
  buttonDisabled: { opacity: 0.3 },
  buttonText: { ...Type.title3, color: Brand.text, lineHeight: 24 },
});

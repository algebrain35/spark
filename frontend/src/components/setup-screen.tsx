// Page layout shared by the onboarding and edit screens: an optional step bar,
// a big title, scrolling content, and a button pinned to the bottom.
import { type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Brand, Space, Type } from '@/constants/theme';

type Props = {
  title: string;
  subtitle?: string;
  /** e.g. { current: 2, total: 4 } shows four bars with the first two filled in. */
  step?: { current: number; total: number };
  children: ReactNode;
  footer: ReactNode;
};

export function SetupScreen({ title, subtitle, step, children, footer }: Props) {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {step ? (
            <View
              style={styles.stepBlock}
              accessibilityRole="progressbar"
              accessibilityLabel={`Step ${step.current} of ${step.total}`}
              accessibilityValue={{ min: 0, max: step.total, now: step.current }}>
              <View style={styles.bars}>
                {Array.from({ length: step.total }, (_, i) => (
                  <View key={i} style={[styles.bar, i < step.current && styles.barDone]} />
                ))}
              </View>
              <Text style={styles.stepText}>
                Step {step.current} of {step.total}
              </Text>
            </View>
          ) : null}
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          <View style={styles.body}>{children}</View>
        </ScrollView>
        <View style={styles.footer}>{footer}</View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Brand.background },
  flex: { flex: 1 },
  content: { paddingHorizontal: Space.xxl, paddingTop: Space.xl, paddingBottom: Space.xxl },
  stepBlock: { gap: Space.s, marginBottom: Space.xxxl },
  bars: { flexDirection: 'row', gap: Space.xs + 2 },
  bar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: Brand.surfaceRaised },
  barDone: { backgroundColor: Brand.yellow },
  stepText: { ...Type.caption, fontWeight: '600', color: Brand.textMuted },
  title: { ...Type.largeTitle, color: Brand.text },
  subtitle: { ...Type.callout, color: Brand.textMuted, marginTop: Space.s },
  body: { gap: Space.xl, marginTop: Space.xxxl },
  footer: { paddingHorizontal: Space.xxl, paddingTop: Space.s, paddingBottom: Space.l },
});

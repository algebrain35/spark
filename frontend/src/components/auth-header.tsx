// Top of the sign-in and sign-up screens: a small Spark tag and a big poster-style heading.
// The heading is Spark's one bold "signature" moment; everything around it stays quiet.
import { StyleSheet, Text, View } from 'react-native';

import { Brand, Space, Type } from '@/constants/theme';

export function AuthHeader({ heading, subtitle }: { heading: string; subtitle: string }) {
  return (
    <View>
      <View style={styles.tag}>
        <View style={styles.dot} />
        <Text style={styles.tagText}>Spark</Text>
      </View>
      <Text style={styles.heading} accessibilityRole="header">
        {heading}
      </Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Space.s,
    backgroundColor: Brand.surface,
    borderRadius: 999,
    paddingHorizontal: Space.m + 2,
    paddingVertical: Space.s,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Brand.pink },
  tagText: { ...Type.subheadline, fontWeight: '600', color: Brand.text },
  heading: {
    ...Type.largeTitle,
    fontSize: 46,
    lineHeight: 46,
    fontWeight: '800',
    letterSpacing: -1.2, // big type reads better with tighter letters
    textTransform: 'uppercase',
    color: Brand.text,
    marginTop: Space.xxl + 4,
  },
  subtitle: { ...Type.body, color: Brand.textMuted, marginTop: Space.m },
});

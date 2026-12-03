// The tab bar for the web preview: a dark pill floating at the bottom,
// with the selected tab shown as a white pill.
import { Tabs, TabList, TabTrigger, TabSlot, TabTriggerSlotProps, TabListProps } from 'expo-router/ui';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand, MinTouch, Space, Type } from '@/constants/theme';

export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="index" href="/" asChild>
            <TabButton>Discover</TabButton>
          </TabTrigger>
          <TabTrigger name="matches" href="/matches" asChild>
            <TabButton>Matches</TabButton>
          </TabTrigger>
          <TabTrigger name="profile" href="/profile" asChild>
            <TabButton>Profile</TabButton>
          </TabTrigger>
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

export function TabButton({ children, isFocused, onPress, onLongPress }: TabTriggerSlotProps) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => pressed && styles.pressed}>
      <View style={[styles.tab, isFocused && styles.tabOn]}>
        <Text style={[styles.tabText, isFocused && styles.tabTextOn]}>{children}</Text>
      </View>
    </Pressable>
  );
}

export function CustomTabList(props: TabListProps) {
  return (
    <View {...props} style={styles.container}>
      <View style={styles.bar}>{props.children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: Space.l,
    width: '100%',
    alignItems: 'center',
  },
  bar: {
    flexDirection: 'row',
    gap: Space.xs,
    padding: Space.xs + 2,
    borderRadius: 999,
    backgroundColor: Brand.surface,
    borderWidth: 1,
    borderColor: Brand.border,
  },
  pressed: { opacity: 0.7 },
  tab: { minHeight: MinTouch, justifyContent: 'center', paddingHorizontal: Space.l + 2, borderRadius: 999 },
  tabOn: { backgroundColor: Brand.text },
  tabText: { ...Type.subheadline, fontWeight: '600', color: Brand.textMuted },
  tabTextOn: { color: Brand.background },
});

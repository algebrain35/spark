import { NativeTabs } from 'expo-router/native-tabs';

import { Brand } from '@/constants/theme';

// The phone's built-in tab bar, in Spark's dark style:
// white for the selected tab, grey for the others.
export default function AppTabs() {
  return (
    <NativeTabs
      backgroundColor={Brand.background}
      indicatorColor={Brand.surfaceRaised}
      tintColor={Brand.text}
      iconColor={{ default: Brand.textMuted, selected: Brand.text }}
      labelStyle={{ default: { color: Brand.textMuted }, selected: { color: Brand.text } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Discover</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require('@/assets/images/tabIcons/home.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="matches">
        <NativeTabs.Trigger.Label>Matches</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require('@/assets/images/tabIcons/matches.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>Profile</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require('@/assets/images/tabIcons/profile.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

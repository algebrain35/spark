// Main app tabs (Discover / Matches / Profile).
// Also keeps the user's location fresh: sent when the app opens, then at most every 15 minutes.
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import AppTabs from '@/components/app-tabs';
import { LOCATION_REFRESH_MS, shareLocation } from '@/lib/location';

export default function TabsLayout() {
  const lastSent = useRef(0);

  useEffect(() => {
    function refreshLocation() {
      if (Date.now() - lastSent.current < LOCATION_REFRESH_MS) return;
      lastSent.current = Date.now();
      // Quietly skip if permission was turned off or the phone is offline.
      shareLocation(false).catch(() => {});
    }

    refreshLocation();
    const whenOpened = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshLocation();
    });
    const timer = setInterval(refreshLocation, LOCATION_REFRESH_MS);
    return () => {
      whenOpened.remove();
      clearInterval(timer);
    };
  }, []);

  return <AppTabs />;
}

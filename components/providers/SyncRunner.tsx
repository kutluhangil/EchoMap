import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useSyncStore } from '@/store/useSyncStore';

/**
 * Drives the optional cloud backup: follows the auth session (which syncs on
 * sign-in) and syncs again whenever the app returns to the foreground. Renders
 * nothing and does nothing when cloud sync isn't configured.
 */
export function SyncRunner() {
  useEffect(() => {
    const { start, sync } = useSyncStore.getState();
    const stop = start();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void sync();
    });
    return () => {
      stop();
      subscription.remove();
    };
  }, []);
  return null;
}

import type { ExpoConfig } from 'expo/config';

/**
 * Dynamic Expo config.
 *
 * Permissions are intentionally minimal: microphone for recording and
 * FOREGROUND-ONLY location for geotagging. Background location is deliberately
 * excluded — it would trigger Google Play's strict review and the app never
 * needs a location while backgrounded. The expo-location / expo-audio config
 * plugins (added by the Cartographer and Sound Keeper) augment these strings.
 */
const config: ExpoConfig = {
  name: 'Echo Map',
  slug: 'echo-map',
  owner: 'kutluhangil',
  version: '1.0.0',
  description:
    'A sound map of your life — record ambient sounds, pin them to a place, and hear them again years later.',
  orientation: 'portrait',
  scheme: 'echomap',
  userInterfaceStyle: 'automatic',
  primaryColor: '#E08A3C',
  icon: './assets/images/icon.png',
  ios: {
    supportsTablet: false,
    bundleIdentifier: 'com.kutluhangil.echomap',
  },
  android: {
    package: 'com.kutluhangil.echomap',
    adaptiveIcon: {
      backgroundColor: '#171A1F',
      foregroundImage: './assets/images/android-icon-foreground.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    permissions: [
      'android.permission.RECORD_AUDIO',
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.ACCESS_COARSE_LOCATION',
    ],
    // Background location is explicitly NOT requested (Play policy).
  },
  plugins: [
    'expo-router',
    'expo-localization',
    'expo-sqlite',
    'expo-sharing',
    [
      'expo-audio',
      {
        microphonePermission:
          'Echo Map records short ambient sounds you choose to capture as memories.',
      },
    ],
    [
      'expo-location',
      {
        // Foreground only — the app reads location while recording, never in
        // the background.
        locationWhenInUsePermission:
          'Echo Map tags your recordings with their location so you can find them on the map.',
        isIosBackgroundLocationEnabled: false,
        isAndroidBackgroundLocationEnabled: false,
      },
    ],
    // Native SDK download uses RNMAPBOX_MAPS_DOWNLOAD_TOKEN from the build env.
    '@rnmapbox/maps',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#171A1F',
        image: './assets/images/splash-icon.png',
        imageWidth: 160,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    eas: {
      projectId: '7e24da34-f700-4f72-b9b1-480651c2c099',
    },
  },
};

export default config;

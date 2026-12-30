import { Platform } from 'react-native';

import { palette } from '@/theme/colors';

/** Public Mapbox access token (pk...). Native uses Mapbox; web uses token-free MapLibre. */
export const MAPBOX_TOKEN = process.env.EXPO_PUBLIC_MAPBOX_TOKEN ?? '';
export const isMapConfigured = Platform.OS === 'web' || MAPBOX_TOKEN.length > 0;

/**
 * Web fallback. The web MapView only takes a style URL, so it keeps Mapbox's
 * dark style, the closest stock match; native draws the bespoke slate style
 * from slateStyle.ts.
 */
export const MAP_STYLE_URL = 'mapbox://styles/mapbox/dark-v11';

export const DEFAULT_ZOOM = 11;
// Mapbox uses [longitude, latitude].
export const DEFAULT_CENTER: [number, number] = [35, 39];

/**
 * Ember pin styling. Each echo is drawn as a soft halo plus a solid dot — the
 * sound-ring motif at map scale. Kept here so the layers stay declarative.
 */
export const pinStyle = {
  haloColor: palette.ember,
  haloOpacity: 0.18,
  haloRadius: 18,
  dotColor: palette.ember,
  dotRadius: 6,
  dotStroke: palette.ink,
};

export const clusterStyle = {
  color: palette.ember,
  textColor: palette.ink,
  strokeColor: palette.ink,
};

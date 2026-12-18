import type { Language } from '@/lib/i18n';
import { palette } from '@/theme/colors';

/**
 * The bespoke "slate" map style, built in code from the palette instead of in
 * Mapbox Studio, so it versions with the app and needs no Studio account.
 *
 * It draws Mapbox Streets v8 tiles with a deliberately short layer list: land,
 * water, parks, buildings, roads, borders, and place names. POIs, transit, and
 * road shields are left out on purpose — the map is the quiet, cool ground and
 * the ember sound pins are the only thing that should glow on it.
 */

type Expression = (string | number | boolean | Expression)[];

const FONT_REGULAR = ['DIN Pro Regular', 'Arial Unicode MS Regular'];
const FONT_MEDIUM = ['DIN Pro Medium', 'Arial Unicode MS Regular'];

const MAJOR_ROADS = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary'];
const MINOR_ROADS = ['street', 'street_limited', 'service', 'track'];
const PARKS = ['park', 'pitch', 'grass', 'wood', 'scrub', 'cemetery', 'national_park'];

/** Streets v8 has no Turkish names; local `name` is Turkish within Turkey. */
function nameField(language: Language): Expression {
  return language === 'en'
    ? ['coalesce', ['get', 'name_en'], ['get', 'name']]
    : ['coalesce', ['get', 'name'], ['get', 'name_en']];
}

/** Line width that grows with zoom: `base` at z10, roughly ×16 by z18. */
function roadWidth(base: number): Expression {
  return ['interpolate', ['exponential', 1.5], ['zoom'], 10, base, 18, base * 16];
}

const labelPaint = (color: string) => ({
  'text-color': color,
  'text-halo-color': palette.ink,
  'text-halo-width': 1.2,
  'text-halo-blur': 0.5,
});

function buildSlateStyle(language: Language) {
  const name = nameField(language);
  return {
    version: 8,
    name: 'Echo Map Slate',
    sources: {
      composite: { type: 'vector', url: 'mapbox://mapbox.mapbox-streets-v8' },
    },
    glyphs: 'mapbox://fonts/mapbox/{fontstack}/{range}.pbf',
    layers: [
      { id: 'land', type: 'background', paint: { 'background-color': palette.mapLand } },
      {
        id: 'parks',
        type: 'fill',
        source: 'composite',
        'source-layer': 'landuse',
        filter: ['match', ['get', 'class'], PARKS, true, false],
        paint: { 'fill-color': palette.mapPark },
      },
      {
        id: 'national-parks',
        type: 'fill',
        source: 'composite',
        'source-layer': 'landuse_overlay',
        filter: ['==', ['get', 'class'], 'national_park'],
        paint: { 'fill-color': palette.mapPark, 'fill-opacity': 0.6 },
      },
      {
        id: 'water',
        type: 'fill',
        source: 'composite',
        'source-layer': 'water',
        paint: { 'fill-color': palette.mapWater },
      },
      {
        id: 'waterways',
        type: 'line',
        source: 'composite',
        'source-layer': 'waterway',
        minzoom: 8,
        paint: {
          'line-color': palette.mapWater,
          'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.5, 16, 4],
        },
      },
      {
        id: 'buildings',
        type: 'fill',
        source: 'composite',
        'source-layer': 'building',
        minzoom: 14,
        filter: ['!=', ['to-string', ['get', 'underground']], 'true'],
        paint: {
          'fill-color': palette.mapBuilding,
          'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14, 0, 15, 1],
        },
      },
      {
        id: 'roads-minor',
        type: 'line',
        source: 'composite',
        'source-layer': 'road',
        minzoom: 12,
        filter: ['match', ['get', 'class'], MINOR_ROADS, true, false],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': palette.mapContour, 'line-width': roadWidth(0.3) },
      },
      {
        id: 'roads-major',
        type: 'line',
        source: 'composite',
        'source-layer': 'road',
        minzoom: 6,
        filter: ['match', ['get', 'class'], MAJOR_ROADS, true, false],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': palette.mapRoadMajor, 'line-width': roadWidth(0.6) },
      },
      {
        id: 'borders-states',
        type: 'line',
        source: 'composite',
        'source-layer': 'admin',
        filter: [
          'all',
          ['==', ['get', 'admin_level'], 1],
          ['!=', ['to-string', ['get', 'maritime']], 'true'],
        ],
        paint: {
          'line-color': palette.mapContour,
          'line-dasharray': [2, 2],
          'line-width': ['interpolate', ['linear'], ['zoom'], 3, 0.4, 10, 1],
        },
      },
      {
        id: 'borders-countries',
        type: 'line',
        source: 'composite',
        'source-layer': 'admin',
        filter: [
          'all',
          ['==', ['get', 'admin_level'], 0],
          ['!=', ['to-string', ['get', 'maritime']], 'true'],
        ],
        paint: {
          'line-color': palette.fogDeep,
          'line-opacity': 0.5,
          'line-width': ['interpolate', ['linear'], ['zoom'], 2, 0.5, 10, 1.5],
        },
      },
      {
        id: 'road-names',
        type: 'symbol',
        source: 'composite',
        'source-layer': 'road',
        minzoom: 14,
        filter: ['has', 'name'],
        layout: {
          'symbol-placement': 'line',
          'text-field': name,
          'text-font': FONT_REGULAR,
          'text-size': 11,
        },
        paint: labelPaint(palette.fogDeep),
      },
      {
        id: 'neighbourhood-names',
        type: 'symbol',
        source: 'composite',
        'source-layer': 'place_label',
        minzoom: 12,
        filter: ['==', ['get', 'class'], 'settlement_subdivision'],
        layout: {
          'text-field': name,
          'text-font': FONT_REGULAR,
          'text-size': 11,
          'text-transform': 'uppercase',
          'text-letter-spacing': 0.1,
        },
        paint: labelPaint(palette.fogDeep),
      },
      {
        id: 'settlement-names',
        type: 'symbol',
        source: 'composite',
        'source-layer': 'place_label',
        filter: ['==', ['get', 'class'], 'settlement'],
        layout: {
          'text-field': name,
          'text-font': FONT_MEDIUM,
          // Bigger places (lower symbolrank) read larger.
          'text-size': ['interpolate', ['linear'], ['get', 'symbolrank'], 1, 16, 18, 11],
        },
        paint: labelPaint(palette.fog),
      },
      {
        id: 'country-names',
        type: 'symbol',
        source: 'composite',
        'source-layer': 'place_label',
        maxzoom: 8,
        filter: ['==', ['get', 'class'], 'country'],
        layout: {
          'text-field': name,
          'text-font': FONT_MEDIUM,
          'text-size': ['interpolate', ['linear'], ['zoom'], 1, 11, 6, 15],
          'text-transform': 'uppercase',
          'text-letter-spacing': 0.15,
        },
        paint: labelPaint(palette.fog),
      },
    ],
  };
}

const cache = new Map<Language, string>();

/** The slate style as the JSON string `MapView`'s `styleJSON` expects. */
export function slateStyleJSON(language: Language): string {
  let json = cache.get(language);
  if (!json) {
    json = JSON.stringify(buildSlateStyle(language));
    cache.set(language, json);
  }
  return json;
}

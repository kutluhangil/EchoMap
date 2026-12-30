import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Crosshair } from 'lucide-react-native';
import {
  LngLatBounds,
  Map as MapLibreMap,
  Popup,
  setWorkerUrl,
  type GeoJSONSource,
  type MapLayerMouseEvent,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/ui';
import { getCurrentCoordinates } from '@/lib/location/geo';
import { isLocated, useEchoStore, type LocatedEcho } from '@/store/useEchoStore';
import { palette } from '@/theme/colors';
import { clusterStyle, DEFAULT_CENTER, DEFAULT_ZOOM, pinStyle } from './mapStyle';

const OPENFREEMAP_DARK_STYLE = 'https://tiles.openfreemap.org/styles/dark';
const SOURCE_ID = 'echoes';

// Metro bundles maplibre-gl into a single file, breaking its relative worker URL.
// build:web copies maplibre-gl-worker.mjs to /maplibre-gl-worker.js so it loads
// same-origin under COOP/COEP.
setWorkerUrl('/maplibre-gl-worker.js');

interface EchoMapProps {
  onSelectEcho?: (id: string) => void;
}

function toFeatureCollection(echoes: LocatedEcho[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: 'FeatureCollection',
    features: echoes.map((echo) => ({
      type: 'Feature',
      id: echo.id,
      properties: {
        id: echo.id,
        title: echo.title,
        locationName: echo.locationName ?? '',
      },
      geometry: { type: 'Point', coordinates: [echo.lng, echo.lat] },
    })),
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function frameEchoes(map: MapLibreMap, echoes: LocatedEcho[]): void {
  if (echoes.length === 0) return;
  if (echoes.length === 1) {
    const only = echoes[0]!;
    map.easeTo({ center: [only.lng, only.lat], zoom: 13, duration: 900 });
    return;
  }
  const bounds = new LngLatBounds();
  for (const echo of echoes) bounds.extend([echo.lng, echo.lat]);
  map.fitBounds(bounds, {
    padding: { top: 80, bottom: 130, left: 60, right: 60 },
    maxZoom: 13,
    duration: 900,
  });
}

/**
 * Web map: MapLibre GL with OpenFreeMap dark vector tiles tinted to Echo Map's
 * cool slate palette, clustered ember pins with concentric halos, hover labels,
 * and recenter — zero API key required so the public demo works out of the box.
 */
export function EchoMap({ onSelectEcho }: EchoMapProps) {
  const echoes = useEchoStore((s) => s.echoes);
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const loadedRef = useRef(false);
  const framedRef = useRef(false);
  const onSelectRef = useRef(onSelectEcho);

  useEffect(() => {
    onSelectRef.current = onSelectEcho;
  }, [onSelectEcho]);

  const located = useMemo(() => echoes.filter(isLocated), [echoes]);
  const locatedRef = useRef(located);
  useEffect(() => {
    locatedRef.current = located;
  }, [located]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const map = new MapLibreMap({
      container,
      style: OPENFREEMAP_DARK_STYLE,
      center: DEFAULT_CENTER,
      zoom: 2.2,
      attributionControl: { compact: true },
    });
    mapRef.current = map;

    const popup = new Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 14,
      className: 'echomap-tooltip',
    });

    map.on('load', () => {
      loadedRef.current = true;

      // Tint the stock dark basemap into Echo Map's cool slate ground.
      try {
        if (map.getLayer('background')) {
          map.setPaintProperty('background', 'background-color', palette.mapLand);
        }
        if (map.getLayer('water')) {
          map.setPaintProperty('water', 'fill-color', palette.mapWater);
        }
      } catch {
        // Ignore if upstream style layer names shift.
      }

      map.addSource(SOURCE_ID, {
        type: 'geojson',
        data: toFeatureCollection(locatedRef.current),
        cluster: true,
        clusterRadius: 50,
        clusterMaxZoom: 14,
      });

      map.addLayer({
        id: 'clusters',
        type: 'circle',
        source: SOURCE_ID,
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': clusterStyle.color,
          'circle-opacity': 0.9,
          'circle-radius': ['step', ['get', 'point_count'], 16, 10, 22, 50, 30],
          'circle-stroke-color': clusterStyle.strokeColor,
          'circle-stroke-width': 2,
        },
      });

      map.addLayer({
        id: 'cluster-count',
        type: 'symbol',
        source: SOURCE_ID,
        filter: ['has', 'point_count'],
        layout: {
          'text-field': ['get', 'point_count_abbreviated'],
          'text-size': 13,
          'text-font': ['Noto Sans Regular'],
        },
        paint: {
          'text-color': clusterStyle.textColor,
        },
      });

      map.addLayer({
        id: 'echo-outer-ring',
        type: 'circle',
        source: SOURCE_ID,
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-color': pinStyle.haloColor,
          'circle-opacity': 0.12,
          'circle-radius': 24,
        },
      });

      map.addLayer({
        id: 'echo-halo',
        type: 'circle',
        source: SOURCE_ID,
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-color': pinStyle.haloColor,
          'circle-opacity': 0.24,
          'circle-radius': 14,
        },
      });

      map.addLayer({
        id: 'echo-dot',
        type: 'circle',
        source: SOURCE_ID,
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-color': pinStyle.dotColor,
          'circle-radius': pinStyle.dotRadius,
          'circle-stroke-color': pinStyle.dotStroke,
          'circle-stroke-width': 2,
        },
      });

      map.on('click', 'clusters', (event: MapLayerMouseEvent) => {
        const feature = event.features?.[0];
        const clusterId = feature?.properties?.cluster_id as number | undefined;
        const geometry = feature?.geometry;
        if (clusterId === undefined || geometry?.type !== 'Point') return;
        const source = map.getSource(SOURCE_ID) as GeoJSONSource | undefined;
        if (!source) return;
        void source.getClusterExpansionZoom(clusterId).then((zoom) => {
          const [lng, lat] = geometry.coordinates;
          if (lng !== undefined && lat !== undefined) {
            map.easeTo({ center: [lng, lat], zoom: Math.min(16, zoom + 0.5), duration: 600 });
          }
        });
      });

      const openEcho = (event: MapLayerMouseEvent) => {
        const id = event.features?.[0]?.properties?.id;
        if (typeof id === 'string') onSelectRef.current?.(id);
      };
      map.on('click', 'echo-dot', openEcho);
      map.on('click', 'echo-halo', openEcho);

      const showTooltip = (event: MapLayerMouseEvent) => {
        map.getCanvas().style.cursor = 'pointer';
        const feature = event.features?.[0];
        const geometry = feature?.geometry;
        if (!feature || geometry?.type !== 'Point') return;
        const [lng, lat] = geometry.coordinates;
        if (lng === undefined || lat === undefined) return;
        const title = String(feature.properties?.title ?? '');
        const place = String(feature.properties?.locationName ?? '');
        const html = `<div style="background:${palette.slateDeep};color:${palette.mist};border:1px solid ${palette.slate};border-radius:8px;padding:6px 10px;font-family:sans-serif;font-size:12px;line-height:1.35"><strong>${escapeHtml(title)}</strong>${place ? `<div style="color:${palette.fog};font-size:11px">${escapeHtml(place)}</div>` : ''}</div>`;
        popup.setLngLat([lng, lat]).setHTML(html).addTo(map);
      };

      const hideTooltip = () => {
        map.getCanvas().style.cursor = '';
        popup.remove();
      };

      map.on('mouseenter', 'echo-dot', showTooltip);
      map.on('mouseleave', 'echo-dot', hideTooltip);
      map.on('mouseenter', 'echo-halo', showTooltip);
      map.on('mouseleave', 'echo-halo', hideTooltip);
      map.on('mouseenter', 'clusters', () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', 'clusters', () => {
        map.getCanvas().style.cursor = '';
      });

      if (locatedRef.current.length > 0 && !framedRef.current) {
        framedRef.current = true;
        frameEchoes(map, locatedRef.current);
      }
    });

    return () => {
      loadedRef.current = false;
      popup.remove();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    const source = map.getSource(SOURCE_ID) as GeoJSONSource | undefined;
    source?.setData(toFeatureCollection(located));
    if (located.length > 0 && !framedRef.current) {
      framedRef.current = true;
      frameEchoes(map, located);
    }
  }, [located]);

  const recenter = useCallback(async () => {
    const coords = await getCurrentCoordinates();
    if (coords) {
      mapRef.current?.easeTo({
        center: [coords.lng, coords.lat],
        zoom: Math.max(DEFAULT_ZOOM, 13),
        duration: 800,
      });
    }
  }, []);

  return (
    <View style={styles.fill}>
      <style>{`.echomap-tooltip .maplibregl-popup-content{background:transparent;padding:0;box-shadow:none}.echomap-tooltip .maplibregl-popup-tip{display:none}`}</style>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />

      <Pressable
        onPress={recenter}
        accessibilityRole="button"
        accessibilityLabel={t('map.recenter')}
        hitSlop={8}
        style={[styles.recenter, { bottom: insets.bottom + 24 }]}
      >
        <Crosshair color={palette.mist} size={22} strokeWidth={1.5} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  recenter: {
    position: 'absolute',
    right: 20,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.slateDeep,
    borderWidth: 1,
    borderColor: palette.slate,
  },
});

import { useCallback, useEffect, useRef, useState } from 'react';
import Mapbox, { Camera, MapView, MarkerView, UserLocation } from '@rnmapbox/maps';
import { Crosshair } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/ui';
import { getCurrentCoordinates } from '@/lib/location/geo';
import { isLocated, useEchoStore } from '@/store/useEchoStore';
import { palette } from '@/theme/colors';
import { DEFAULT_CENTER, DEFAULT_ZOOM, MAP_STYLE_URL, MAPBOX_TOKEN } from './mapStyle';
import { PinCluster } from './PinCluster';
import { slateStyleJSON } from './slateStyle';
import { SoundRingPin } from './SoundRingPin';

Mapbox.setAccessToken(MAPBOX_TOKEN);

interface EchoMapProps {
  onSelectEcho?: (id: string) => void;
}

/**
 * The custom slate Mapbox map: clustered ember pins, the selected echo marked
 * with the animated Skia sound-ring, the user's location, and a recenter
 * control. Tapping a pin selects it and notifies the parent (the Memory Weaver
 * opens the detail screen).
 */
export function EchoMap({ onSelectEcho }: EchoMapProps) {
  const echoes = useEchoStore((s) => s.echoes);
  const mapRef = useRef<MapView>(null);
  const cameraRef = useRef<Camera>(null);
  const insets = useSafeAreaInsets();
  const { t, i18n } = useTranslation();
  // Labels follow the app language; the slate style is cached per language.
  const styleProps =
    Platform.OS === 'web'
      ? { styleURL: MAP_STYLE_URL }
      : { styleJSON: slateStyleJSON(i18n.language === 'tr' ? 'tr' : 'en') };
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Only echoes with a fix can be placed; the rest live in the timeline.
  const located = echoes.filter(isLocated);
  const selected = selectedId ? (located.find((e) => e.id === selectedId) ?? null) : null;

  // On first load, frame all the memories instead of dropping the user on the
  // default world view — the map should open already telling their story.
  const framed = useRef(false);
  const locatedCount = located.length;
  useEffect(() => {
    if (framed.current || locatedCount === 0) return;
    framed.current = true;
    const lngs = located.map((e) => e.lng);
    const lats = located.map((e) => e.lat);
    const id = setTimeout(() => {
      if (locatedCount === 1) {
        cameraRef.current?.setCamera({
          centerCoordinate: [lngs[0]!, lats[0]!],
          zoomLevel: 13,
          animationDuration: 900,
        });
      } else {
        cameraRef.current?.fitBounds(
          [Math.max(...lngs), Math.max(...lats)],
          [Math.min(...lngs), Math.min(...lats)],
          [120, 80, 200, 80],
          900,
        );
      }
    }, 350);
    return () => clearTimeout(id);
    // Frame once when the first located echoes arrive; intentionally not reactive
    // to later additions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locatedCount]);

  const recenter = useCallback(async () => {
    const coords = await getCurrentCoordinates();
    if (coords) {
      cameraRef.current?.setCamera({
        centerCoordinate: [coords.lng, coords.lat],
        zoomLevel: 14,
        animationDuration: 800,
      });
    }
  }, []);

  const handleEchoPress = useCallback(
    (id: string) => {
      setSelectedId(id);
      onSelectEcho?.(id);
    },
    [onSelectEcho],
  );

  const handleClusterPress = useCallback(async (coordinates: [number, number]) => {
    const currentZoom = (await mapRef.current?.getZoom().catch(() => null)) ?? DEFAULT_ZOOM;
    cameraRef.current?.setCamera({
      centerCoordinate: coordinates,
      zoomLevel: Math.min(16, currentZoom + 2),
      animationDuration: 600,
    });
  }, []);

  return (
    <View style={styles.fill}>
      <MapView
        ref={mapRef}
        style={styles.fill}
        {...styleProps}
        scaleBarEnabled={false}
        compassEnabled={false}
        attributionPosition={{ bottom: 8, left: 8 }}
      >
        <Camera
          ref={cameraRef}
          defaultSettings={{ centerCoordinate: DEFAULT_CENTER, zoomLevel: DEFAULT_ZOOM }}
        />
        <UserLocation visible androidRenderMode="normal" />
        <PinCluster
          echoes={located}
          onPressEcho={handleEchoPress}
          onPressCluster={(coords) => void handleClusterPress(coords)}
        />
        {selected ? (
          <MarkerView
            coordinate={[selected.lng, selected.lat]}
            anchor={{ x: 0.5, y: 0.5 }}
            allowOverlap
          >
            <SoundRingPin />
          </MarkerView>
        ) : null}
      </MapView>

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

import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';

/**
 * Waveform bars persisted as a small sidecar JSON next to each echo's audio
 * (`<id>.waveform.json`). Keeping them as files rather than a database column
 * keeps the metadata row lean and lets the audio and its waveform travel
 * together (export, cloud sync). The echoes directory is created by the audio
 * file store before this runs. The web build has no file system, so there the
 * bars live in localStorage under the same name.
 */

const isWeb = Platform.OS === 'web';

const DOCUMENT_DIR = FileSystem.documentDirectory ?? '';
const DIR = `${DOCUMENT_DIR}echoes/`;

// Bars never change once a recording is saved, so a waveform read from disk can
// be kept in memory for the rest of the session. This is what keeps the timeline
// smooth: FlatList remounts rows as they scroll back into view, and without this
// each remount would re-read and re-parse the sidecar for bars we already had.
const cache = new Map<string, number[]>();

function waveformUri(id: string): string {
  return `${DIR}${id}.waveform.json`;
}

export async function saveWaveform(id: string, bars: number[]): Promise<void> {
  cache.set(id, bars);
  const json = JSON.stringify(bars);
  if (isWeb) localStorage.setItem(waveformUri(id), json);
  else await FileSystem.writeAsStringAsync(waveformUri(id), json);
}

/** Synchronous cache peek so a row can paint instantly, without a blank frame. */
export function getCachedWaveform(id: string): number[] | null {
  return cache.get(id) ?? null;
}

export async function loadWaveform(id: string): Promise<number[] | null> {
  const cached = cache.get(id);
  if (cached) return cached;
  try {
    const json = isWeb
      ? localStorage.getItem(waveformUri(id))
      : await FileSystem.readAsStringAsync(waveformUri(id));
    if (json === null) return null;
    const parsed: unknown = JSON.parse(json);
    if (!Array.isArray(parsed)) return null;
    const bars = parsed as number[];
    cache.set(id, bars);
    return bars;
  } catch {
    return null;
  }
}

export async function deleteWaveform(id: string): Promise<void> {
  cache.delete(id);
  if (isWeb) localStorage.removeItem(waveformUri(id));
  else await FileSystem.deleteAsync(waveformUri(id), { idempotent: true });
}

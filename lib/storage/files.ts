import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';

import { bytesToBase64 } from '@/lib/utils/base64';

/**
 * Audio file storage in the app sandbox. Recordings live under
 * `<documentDirectory>/echoes/<id>.m4a`, separate from the SQLite metadata so
 * the database stays small and audio can be exported or synced on its own.
 *
 * Uses the stable legacy file-system API; it can move to the new File/Directory
 * API later without changing this module's surface.
 */

const isWeb = Platform.OS === 'web';
const DOCUMENT_DIR = FileSystem.documentDirectory ?? '';
const AUDIO_DIR = `${DOCUMENT_DIR}echoes/`;

async function ensureAudioDir(): Promise<void> {
  const info = await FileSystem.getInfoAsync(AUDIO_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(AUDIO_DIR, { intermediates: true });
  }
}

async function fetchUriAsBase64(uri: string): Promise<{ base64: string; mime: string }> {
  const response = await fetch(uri);
  const mime = response.headers.get('content-type') ?? 'audio/webm';
  const bytes = new Uint8Array(await response.arrayBuffer());
  return { base64: bytesToBase64(bytes), mime };
}

/** Canonical sandbox path for an echo's audio. */
export function audioUri(id: string): string {
  return `${AUDIO_DIR}${id}.m4a`;
}

/** Move a freshly recorded file into the sandbox, keyed by the echo id. */
export async function persistRecording(sourceUri: string, id: string): Promise<string> {
  if (isWeb) {
    if (sourceUri.startsWith('data:')) return sourceUri;
    const { base64, mime } = await fetchUriAsBase64(sourceUri);
    if (sourceUri.startsWith('blob:') && typeof URL !== 'undefined') {
      URL.revokeObjectURL(sourceUri);
    }
    return `data:${mime};base64,${base64}`;
  }
  await ensureAudioDir();
  const dest = audioUri(id);
  await FileSystem.moveAsync({ from: sourceUri, to: dest });
  return dest;
}

export async function deleteAudio(uri: string): Promise<void> {
  if (isWeb) {
    if (uri.startsWith('blob:') && typeof URL !== 'undefined') {
      URL.revokeObjectURL(uri);
    }
    return;
  }
  await FileSystem.deleteAsync(uri, { idempotent: true });
}

export async function audioExists(uri: string): Promise<boolean> {
  if (isWeb) return uri.length > 0;
  return (await FileSystem.getInfoAsync(uri)).exists;
}

/** Download remote audio into the sandbox under the echo id. */
export async function downloadAudio(url: string, id: string): Promise<string> {
  if (isWeb) {
    const { base64, mime } = await fetchUriAsBase64(url);
    return `data:${mime};base64,${base64}`;
  }
  await ensureAudioDir();
  const dest = audioUri(id);
  const result = await FileSystem.downloadAsync(url, dest);
  if (result.status !== 200) throw new Error(`Audio download failed (${result.status})`);
  return dest;
}

/** Read an audio file as base64 (used by export and cloud upload). */
export async function readAudioBase64(uri: string): Promise<string> {
  if (isWeb) {
    if (uri.startsWith('data:')) {
      const comma = uri.indexOf(',');
      return comma >= 0 ? uri.slice(comma + 1) : '';
    }
    return (await fetchUriAsBase64(uri)).base64;
  }
  return FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
}

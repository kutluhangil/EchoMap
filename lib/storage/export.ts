import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import JSZip from 'jszip';
import { Platform } from 'react-native';

import { listEchoes } from '@/lib/db/echoes';
import { readAudioBase64 } from './files';

export interface ExportOptions {
  dialogTitle?: string;
}

function extensionFor(audioPath: string): string {
  if (audioPath.startsWith('data:audio/wav') || audioPath.endsWith('.wav')) return 'wav';
  if (audioPath.startsWith('data:audio/webm') || audioPath.endsWith('.webm')) return 'webm';
  return 'm4a';
}

/**
 * Export every echo as a single zip — `echoes.json` metadata plus the audio
 * files — and hand it to the system share sheet (or trigger a download on web).
 * Gives users a portable, local-first backup without any account.
 * Returns the number of exported echoes (0 if none exist).
 */
export async function exportEchoes(options?: ExportOptions): Promise<number> {
  const rows = listEchoes();
  if (rows.length === 0) return 0;

  const zip = new JSZip();
  zip.file('echoes.json', JSON.stringify(rows, null, 2));

  const audio = zip.folder('audio');
  for (const row of rows) {
    try {
      const base64 = await readAudioBase64(row.audioPath);
      if (base64) {
        audio?.file(`${row.id}.${extensionFor(row.audioPath)}`, base64, { base64: true });
      }
    } catch {
      // Skip rows whose audio file is missing rather than failing the export.
    }
  }

  if (Platform.OS === 'web') {
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'echo-map-export.zip';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    return rows.length;
  }

  const content = await zip.generateAsync({ type: 'base64' });
  const outUri = `${FileSystem.cacheDirectory ?? ''}echo-map-export.zip`;
  await FileSystem.writeAsStringAsync(outUri, content, {
    encoding: FileSystem.EncodingType.Base64,
  });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(outUri, {
      mimeType: 'application/zip',
      dialogTitle: options?.dialogTitle ?? 'Export echoes',
    });
  }
  return rows.length;
}

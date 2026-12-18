import type { SupabaseClient } from '@supabase/supabase-js';

import { deleteWaveform, loadWaveform, saveWaveform } from '@/lib/audio/waveform';
import {
  clearSyncState,
  deleteEcho,
  getEcho,
  listEchoes,
  listUnsynced,
  markSynced,
  upsertEcho,
} from '@/lib/db/echoes';
import type { EchoRow } from '@/lib/db/schema';
import { isDemoId } from '@/lib/db/seed';
import { audioExists, deleteAudio, downloadAudio, readAudioBase64 } from '@/lib/storage/files';
import { storage } from '@/lib/storage/kv';
import { base64ToBytes } from '@/lib/utils/base64';
import { requireSupabase } from './supabase';

const TABLE = 'echoes';
const BUCKET = 'echo-audio';
const TOMBSTONES_KEY = 'sync.tombstones';
const SIGNED_URL_TTL_S = 60;
const LIST_PAGE = 1000;

/** Remote row shape (snake_case columns from Postgres). */
export interface RemoteEcho {
  id: string;
  user_id: string;
  title: string;
  note: string | null;
  lat: number | null;
  lng: number | null;
  location_name: string | null;
  audio_path: string;
  duration_ms: number;
  created_at: number;
  updated_at: number;
}

export interface SyncResult {
  pulled: number;
  pushed: number;
  removed: number;
}

const audioObject = (userId: string, id: string) => `${userId}/${id}.m4a`;
const waveformObject = (userId: string, id: string) => `${userId}/${id}.json`;

// Deletions of already-synced echoes are queued here so they still reach the
// cloud when the user deleted them offline. MMKV keeps the queue across launches.
function readTombstones(): Set<string> {
  const raw = storage.getString(TOMBSTONES_KEY);
  return new Set(raw ? (JSON.parse(raw) as string[]) : []);
}

function writeTombstones(ids: Set<string>): void {
  if (ids.size === 0) storage.remove(TOMBSTONES_KEY);
  else storage.set(TOMBSTONES_KEY, JSON.stringify([...ids]));
}

/** Queue a cloud delete for an echo that had been pushed before. */
export function queueRemoteDelete(id: string): void {
  const ids = readTombstones();
  ids.add(id);
  writeTombstones(ids);
}

async function flushDeletes(client: SupabaseClient, userId: string): Promise<void> {
  const ids = [...readTombstones()];
  if (ids.length === 0) return;
  const { error } = await client.from(TABLE).delete().eq('user_id', userId).in('id', ids);
  if (error) throw error;
  await client.storage
    .from(BUCKET)
    .remove(ids.flatMap((id) => [audioObject(userId, id), waveformObject(userId, id)]));
  writeTombstones(new Set());
}

async function signedUrl(client: SupabaseClient, path: string): Promise<string> {
  const { data, error } = await client.storage.from(BUCKET).createSignedUrl(path, SIGNED_URL_TTL_S);
  if (error) throw error;
  return data.signedUrl;
}

// The waveform sidecar is a nicety: a missing one only leaves the row's
// mini-waveform blank, so failures here never fail the sync.
async function pullWaveform(client: SupabaseClient, userId: string, id: string): Promise<void> {
  try {
    const response = await fetch(await signedUrl(client, waveformObject(userId, id)));
    if (!response.ok) return;
    const bars = (await response.json()) as unknown;
    if (Array.isArray(bars)) {
      await saveWaveform(
        id,
        bars.filter((b): b is number => typeof b === 'number'),
      );
    }
  } catch {
    // Echoes pushed before sidecars existed have none.
  }
}

async function removeLocal(row: EchoRow): Promise<void> {
  deleteEcho(row.id);
  await deleteAudio(row.audioPath);
  await deleteWaveform(row.id);
}

/**
 * Bring the cloud copy down and merge it with last-write-wins on `updated_at`.
 * The full remote set is read each time (metadata only — a personal archive is
 * small), which also reveals echoes deleted on another device: a local row that
 * was synced before but is gone remotely is removed here too.
 */
async function fetchAllRemote(client: SupabaseClient, userId: string): Promise<RemoteEcho[]> {
  // PostgREST caps a response (1000 rows by default). Paging matters for
  // correctness, not just completeness: a row missing from a truncated read
  // would look deleted remotely and be removed from the device below.
  const rows: RemoteEcho[] = [];
  for (;;) {
    const from = rows.length;
    const { data, error } = await client
      .from(TABLE)
      .select('*')
      .eq('user_id', userId)
      .order('id')
      .range(from, from + LIST_PAGE - 1);
    if (error) throw error;
    const page = (data ?? []) as RemoteEcho[];
    // Advance by what actually arrived and stop only on an empty page: a project
    // may cap rows below LIST_PAGE, which a fixed stride would skip over.
    if (page.length === 0) return rows;
    rows.push(...page);
  }
}

async function pull(
  client: SupabaseClient,
  userId: string,
): Promise<Pick<SyncResult, 'pulled' | 'removed'>> {
  const remote = await fetchAllRemote(client, userId);
  const tombstones = readTombstones();
  const remoteIds = new Set(remote.map((r) => r.id));

  let pulled = 0;
  for (const row of remote) {
    if (tombstones.has(row.id)) continue;
    const local = getEcho(row.id);
    if (local && local.updatedAt >= row.updated_at) continue;

    let audioPath = local?.audioPath;
    if (!audioPath || !(await audioExists(audioPath))) {
      audioPath = await downloadAudio(await signedUrl(client, row.audio_path), row.id);
      await pullWaveform(client, userId, row.id);
    }

    upsertEcho({
      id: row.id,
      title: row.title,
      note: row.note,
      lat: row.lat,
      lng: row.lng,
      locationName: row.location_name,
      audioPath,
      durationMs: row.duration_ms,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      // Equal to updatedAt, so the row isn't queued to be pushed straight back.
      syncedAt: row.updated_at,
    });
    pulled++;
  }

  let removed = 0;
  for (const row of listEchoes()) {
    if (row.syncedAt != null && !remoteIds.has(row.id) && !isDemoId(row.id)) {
      await removeLocal(row);
      removed++;
    }
  }

  return { pulled, removed };
}

/**
 * Push locally-changed echoes. Audio and the waveform sidecar go up only on an
 * echo's first push — later edits touch metadata alone, so renaming a memory
 * doesn't re-upload its recording. Paths are per user, so RLS and the storage
 * policy keep accounts isolated.
 */
async function push(client: SupabaseClient, userId: string): Promise<number> {
  const pending = listUnsynced().filter((row) => !isDemoId(row.id));

  for (const row of pending) {
    const path = audioObject(userId, row.id);
    if (row.syncedAt == null) {
      const bytes = base64ToBytes(await readAudioBase64(row.audioPath));
      const upload = await client.storage
        .from(BUCKET)
        .upload(path, bytes, { contentType: 'audio/m4a', upsert: true });
      if (upload.error) throw upload.error;

      const bars = await loadWaveform(row.id);
      if (bars) {
        await client.storage
          .from(BUCKET)
          .upload(waveformObject(userId, row.id), JSON.stringify(bars), {
            contentType: 'application/json',
            upsert: true,
          });
      }
    }

    const { error } = await client.from(TABLE).upsert({
      id: row.id,
      user_id: userId,
      title: row.title,
      note: row.note,
      lat: row.lat,
      lng: row.lng,
      location_name: row.locationName,
      audio_path: path,
      duration_ms: row.durationMs,
      created_at: row.createdAt,
      updated_at: row.updatedAt,
    } satisfies RemoteEcho);
    if (error) throw error;

    // The row's own timestamp, not the clock: an edit made mid-push stays newer
    // and is picked up by the next pass.
    markSynced(row.id, row.updatedAt);
  }

  return pending.length;
}

/**
 * One full sync pass: queued deletes first (so they can't be pulled back),
 * then pull-and-merge, then push whatever is still newer locally.
 */
export async function syncEchoes(userId: string): Promise<SyncResult> {
  const client = requireSupabase();
  await flushDeletes(client, userId);
  const { pulled, removed } = await pull(client, userId);
  const pushed = await push(client, userId);
  return { pulled, pushed, removed };
}

/**
 * Drop all per-account sync state. Local echoes stay on the device; they are
 * simply treated as never pushed, so a later sign-in backs them up again.
 */
export function resetSyncState(): void {
  clearSyncState();
  writeTombstones(new Set());
}

/**
 * Delete all of a user's cloud data and the account itself. Removing the auth
 * user requires service-role access, so that step runs in a privileged
 * `delete-account` Edge Function (Google Play requires an in-app deletion path
 * when accounts exist). See docs/supabase-setup.sql.
 */
export async function deleteAccount(userId: string): Promise<void> {
  const client = requireSupabase();
  const { error: rowsError } = await client.from(TABLE).delete().eq('user_id', userId);
  if (rowsError) throw rowsError;

  // Storage has no prefix delete: list the user's folder page by page. Removing
  // a page shifts the rest up, so the listing always restarts at offset 0.
  for (;;) {
    const { data: files, error } = await client.storage
      .from(BUCKET)
      .list(userId, { limit: LIST_PAGE });
    if (error) throw error;
    if (!files?.length) break;
    const { error: removeError } = await client.storage
      .from(BUCKET)
      .remove(files.map((f) => `${userId}/${f.name}`));
    if (removeError) throw removeError;
    if (files.length < LIST_PAGE) break;
  }

  const { error } = await client.functions.invoke('delete-account');
  if (error) throw error;
  await client.auth.signOut();
  resetSyncState();
}

import { desc, eq, gt, isNull, or } from 'drizzle-orm';

import { getDb } from './client';
import { echoes, type EchoRow, type NewEchoRow } from './schema';

/**
 * Repository for the `echoes` table. expo-sqlite is synchronous, so these
 * return immediately; the store layers async file-system work on top.
 */

/** All echoes, newest first (matches the timeline and map ordering). */
export function listEchoes(): EchoRow[] {
  return getDb().select().from(echoes).orderBy(desc(echoes.createdAt)).all();
}

export function getEcho(id: string): EchoRow | undefined {
  return getDb().select().from(echoes).where(eq(echoes.id, id)).get();
}

export function insertEcho(row: NewEchoRow): void {
  getDb().insert(echoes).values(row).run();
}

export function updateEcho(id: string, patch: Partial<NewEchoRow>): void {
  getDb().update(echoes).set(patch).where(eq(echoes.id, id)).run();
}

export function deleteEcho(id: string): void {
  getDb().delete(echoes).where(eq(echoes.id, id)).run();
}

/** Rows changed since their last successful cloud push — the sync queue. */
export function listUnsynced(): EchoRow[] {
  return getDb()
    .select()
    .from(echoes)
    .where(or(isNull(echoes.syncedAt), gt(echoes.updatedAt, echoes.syncedAt)))
    .all();
}

export function markSynced(id: string, syncedAt: number): void {
  getDb().update(echoes).set({ syncedAt }).where(eq(echoes.id, id)).run();
}

/** Insert a row, or overwrite every column of an existing one (used by cloud pull). */
export function upsertEcho(row: NewEchoRow): void {
  const { id: _id, ...rest } = row;
  getDb().insert(echoes).values(row).onConflictDoUpdate({ target: echoes.id, set: rest }).run();
}

/**
 * Forget every row's push state so the next sync re-uploads it. Called when the
 * signed-in account changes or is deleted, since `syncedAt` is per account.
 */
export function clearSyncState(): void {
  getDb().update(echoes).set({ syncedAt: null }).run();
}

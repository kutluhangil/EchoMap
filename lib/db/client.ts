import { drizzle, type ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import { openDatabaseAsync, openDatabaseSync } from 'expo-sqlite';
import { Platform } from 'react-native';

import * as schema from './schema';

export const DATABASE_NAME = 'echo-map.db';

type Database = ExpoSQLiteDatabase<typeof schema>;

let instance: Database | null = null;

/**
 * Opens the local database. Call once, before any query.
 *
 * On web, expo-sqlite runs wa-sqlite in a worker and answers sync calls by
 * blocking the main thread until the worker replies. The worker only starts
 * once the main thread yields, so a sync open at startup waits on itself and
 * times out. One async round trip first boots the worker and loads the wasm.
 */
export async function openDatabase(): Promise<Database> {
  if (instance) return instance;
  if (Platform.OS === 'web') {
    const boot = await openDatabaseAsync(DATABASE_NAME);
    await boot.closeAsync();
  }
  // `enableChangeListener` lets Drizzle's useLiveQuery react to writes, so the
  // map and timeline can update without manual refetching.
  const expoDb = openDatabaseSync(DATABASE_NAME, { enableChangeListener: true });
  instance = drizzle(expoDb, { schema });
  return instance;
}

/** Typed Drizzle client over the local SQLite database. */
export function getDb(): Database {
  if (!instance) throw new Error('Database used before openDatabase() resolved');
  return instance;
}

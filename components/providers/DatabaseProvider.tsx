import { useEffect, useState, type ReactNode } from 'react';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { openDatabase } from '@/lib/db/client';
import migrations from '@/lib/db/migrations/migrations';
import { useEchoStore } from '@/store/useEchoStore';
import { useTheme } from '@/theme/ThemeProvider';

type Database = Awaited<ReturnType<typeof openDatabase>>;

/**
 * Opens the local database, runs migrations, then renders the app and hydrates
 * the echo store. Gating here guarantees every screen sees an up-to-date schema
 * and the initial set of echoes.
 */
export function DatabaseProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<Database | null>(null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    openDatabase().then(setDb, (e: unknown) =>
      setError(e instanceof Error ? e : new Error(String(e))),
    );
  }, []);

  if (error) return <Failure message={error.message} />;
  if (!db) return <Loading />;
  return <Migrated db={db}>{children}</Migrated>;
}

function Migrated({ db, children }: { db: Database; children: ReactNode }) {
  const { success, error } = useMigrations(db, migrations);
  const hydrate = useEchoStore((s) => s.hydrate);
  const seedDemo = useEchoStore((s) => s.seedDemo);

  useEffect(() => {
    if (!success) return;
    // The web build is a public demo: seed a curated dataset into an empty
    // store so the map, timeline, and globe arrive alive. seedDemo refreshes
    // state itself and no-ops when echoes already exist. Native stays empty.
    if (Platform.OS === 'web') {
      void seedDemo();
    } else {
      hydrate();
    }
  }, [success, hydrate, seedDemo]);

  if (error) return <Failure message={error.message} />;
  if (!success) return <Loading />;
  return <>{children}</>;
}

function Loading() {
  const { colors } = useTheme();
  return (
    <View style={[styles.center, { backgroundColor: colors.background }]}>
      <ActivityIndicator color={colors.accent} />
    </View>
  );
}

function Failure({ message }: { message: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.center, { backgroundColor: colors.background }]}>
      <Text variant="body" color="error" center>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
});

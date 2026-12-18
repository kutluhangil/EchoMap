import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { report } from '@/lib/observability/report';
import { zustandMMKVStorage } from '@/lib/storage/kv';
import * as auth from '@/lib/sync/auth';
import { deleteAccount, resetSyncState, syncEchoes, type SyncResult } from '@/lib/sync/sync-engine';
import { isCloudConfigured } from '@/lib/sync/supabase';
import { useEchoStore } from './useEchoStore';

export type SyncStatus = 'disabled' | 'idle' | 'syncing' | 'error';

export interface CloudUser {
  id: string;
  email: string | null;
}

interface SyncState {
  /** Signed-in cloud account; null while local-only. */
  user: CloudUser | null;
  status: SyncStatus;
  lastSyncedAt?: number;
  error?: string;
  /** Subscribe to auth changes; returns the unsubscribe. No-op without cloud config. */
  start: () => () => void;
  signIn: (email: string, password: string) => Promise<void>;
  /** Resolves true when the account still needs email confirmation. */
  signUp: (email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  sync: () => Promise<SyncResult | null>;
  deleteAccount: () => Promise<void>;
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * Optional cloud backup state. The app is local-first: with no Supabase keys
 * configured this stays `disabled` and every action is a no-op. Signing in
 * triggers a sync; switching or leaving an account resets per-account push
 * state so nothing is attributed to the wrong account.
 */
export const useSyncStore = create<SyncState>()(
  persist(
    (set, get) => ({
      user: null,
      status: 'disabled',
      lastSyncedAt: undefined,
      error: undefined,

      start: () => {
        if (!isCloudConfigured) return () => {};
        return auth.onUserChange((next) => {
          const prev = get().user;
          if (prev?.id === next?.id) return;
          if (prev) resetSyncState();
          set({
            user: next ? { id: next.id, email: next.email ?? null } : null,
            status: next ? 'idle' : 'disabled',
            error: undefined,
            lastSyncedAt: next ? get().lastSyncedAt : undefined,
          });
          if (next) void get().sync();
        });
      },

      signIn: async (email, password) => {
        await auth.signInWithEmail(email, password);
      },

      signUp: async (email, password) => {
        const { needsConfirmation } = await auth.signUpWithEmail(email, password);
        return needsConfirmation;
      },

      signOut: async () => {
        await auth.signOut();
      },

      sync: async () => {
        const { user, status } = get();
        if (!user || status === 'syncing') return null;
        set({ status: 'syncing', error: undefined });
        try {
          const result = await syncEchoes(user.id);
          set({ status: 'idle', lastSyncedAt: Date.now() });
          return result;
        } catch (error) {
          report(error, { where: 'sync' });
          set({ status: 'error', error: message(error) });
          return null;
        } finally {
          // Pulls and remote deletions change rows underneath the UI.
          useEchoStore.getState().hydrate();
        }
      },

      deleteAccount: async () => {
        const { user } = get();
        if (!user) return;
        await deleteAccount(user.id);
      },
    }),
    {
      name: 'echo-sync',
      storage: createJSONStorage(() => zustandMMKVStorage),
      partialize: (s) => ({ lastSyncedAt: s.lastSyncedAt }),
    },
  ),
);

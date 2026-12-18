import type { User } from '@supabase/supabase-js';

import { requireSupabase } from './supabase';

/**
 * Thin wrappers around Supabase Auth for the optional cloud backup. All of
 * these throw if cloud sync isn't configured (see `requireSupabase`).
 */

export interface SignUpResult {
  user: User | null;
  /** True when the project requires email confirmation before a session exists. */
  needsConfirmation: boolean;
}

export async function signUpWithEmail(email: string, password: string): Promise<SignUpResult> {
  const { data, error } = await requireSupabase().auth.signUp({ email, password });
  if (error) throw error;
  return { user: data.user, needsConfirmation: data.session === null };
}

export async function signInWithEmail(email: string, password: string): Promise<User | null> {
  const { data, error } = await requireSupabase().auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.user;
}

export async function signOut(): Promise<void> {
  const { error } = await requireSupabase().auth.signOut();
  if (error) throw error;
}

/** Calls back with the signed-in user (or null) now and on every auth change. */
export function onUserChange(callback: (user: User | null) => void): () => void {
  const { data } = requireSupabase().auth.onAuthStateChange((_event, session) => {
    callback(session?.user ?? null);
  });
  return () => data.subscription.unsubscribe();
}

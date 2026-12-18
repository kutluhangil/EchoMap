import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, View } from 'react-native';

import { Button, Field, Pressable, Text } from '@/components/ui';
import { report } from '@/lib/observability/report';
import { isCloudConfigured } from '@/lib/sync/supabase';
import { formatRelativeAge } from '@/lib/utils/format';
import { useSyncStore } from '@/store/useSyncStore';
import { toast } from '@/store/useToastStore';
import { useTheme } from '@/theme/ThemeProvider';
import { SettingsRow, SettingsSection, settingsStyles } from './SettingsSection';

const MIN_PASSWORD = 6;

/**
 * Optional cloud backup: email sign-in, manual sync, sign-out, and the in-app
 * account deletion Google Play requires. Hidden entirely when the build has no
 * Supabase keys, so the default app never mentions accounts.
 */
export function CloudSection() {
  const { t } = useTranslation();
  const user = useSyncStore((s) => s.user);
  if (!isCloudConfigured) return null;
  return (
    <SettingsSection title={t('settings.cloud.title')}>
      {user ? <SignedIn email={user.email} /> : <SignedOut />}
    </SettingsSection>
  );
}

function SignedOut() {
  const { space } = useTheme();
  const { t } = useTranslation();
  const signIn = useSyncStore((s) => s.signIn);
  const signUp = useSyncStore((s) => s.signUp);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<'signIn' | 'signUp' | null>(null);

  const submit = async (mode: 'signIn' | 'signUp') => {
    if (!email.includes('@') || password.length < MIN_PASSWORD) {
      toast.error(t('settings.cloud.missingFields'));
      return;
    }
    setBusy(mode);
    try {
      if (mode === 'signIn') {
        await signIn(email.trim(), password);
      } else if (await signUp(email.trim(), password)) {
        toast.info(t('settings.cloud.confirmEmail'));
      }
      setPassword('');
    } catch (error) {
      report(error, { where: `cloud.${mode}` });
      toast.error(t('settings.cloud.authFailed'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={{ gap: space.md }}>
      <Text variant="caption" color="textMuted">
        {t('settings.cloud.description')}
      </Text>
      <Field
        label={t('settings.cloud.email')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <Field
        label={t('settings.cloud.password')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="password"
        textContentType="password"
      />
      <Button
        label={t('settings.cloud.signIn')}
        onPress={() => void submit('signIn')}
        loading={busy === 'signIn'}
        disabled={busy !== null}
        fullWidth
      />
      <Button
        label={t('settings.cloud.signUp')}
        variant="secondary"
        onPress={() => void submit('signUp')}
        loading={busy === 'signUp'}
        disabled={busy !== null}
        fullWidth
      />
    </View>
  );
}

function SignedIn({ email }: { email: string | null }) {
  const { space } = useTheme();
  const { t, i18n } = useTranslation();
  const status = useSyncStore((s) => s.status);
  const lastSyncedAt = useSyncStore((s) => s.lastSyncedAt);
  const sync = useSyncStore((s) => s.sync);
  const signOut = useSyncStore((s) => s.signOut);
  const deleteAccount = useSyncStore((s) => s.deleteAccount);

  const syncNow = async () => {
    const result = await sync();
    if (result) toast.success(t('settings.cloud.synced'));
    else if (useSyncStore.getState().status === 'error')
      toast.error(t('settings.cloud.syncFailed'));
  };

  const leave = async () => {
    try {
      await signOut();
    } catch (error) {
      report(error, { where: 'cloud.signOut' });
      toast.error(t('errors.generic'));
    }
  };

  const confirmDelete = () => {
    Alert.alert(t('settings.cloud.deleteTitle'), t('settings.cloud.deleteMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          deleteAccount()
            .then(() => toast.success(t('settings.cloud.deleted')))
            .catch((error: unknown) => {
              report(error, { where: 'cloud.deleteAccount' });
              toast.error(t('errors.generic'));
            });
        },
      },
    ]);
  };

  return (
    <View style={{ gap: space.md }}>
      <SettingsRow label={t('settings.cloud.account')}>
        <Text variant="caption" color="textMuted" numberOfLines={1} style={{ flexShrink: 1 }}>
          {email ?? '—'}
        </Text>
      </SettingsRow>
      <SettingsRow label={t('settings.cloud.lastSynced')}>
        <Text variant="data" color={status === 'error' ? 'error' : 'textMuted'}>
          {lastSyncedAt
            ? formatRelativeAge(lastSyncedAt, i18n.language)
            : t('settings.cloud.never')}
        </Text>
      </SettingsRow>
      <Button
        label={t('settings.cloud.syncNow')}
        variant="secondary"
        onPress={() => void syncNow()}
        loading={status === 'syncing'}
        fullWidth
      />
      <Button
        label={t('settings.cloud.signOut')}
        variant="ghost"
        onPress={() => void leave()}
        fullWidth
      />
      <Pressable
        accessibilityRole="button"
        haptic="medium"
        onPress={confirmDelete}
        style={[settingsStyles.row, { justifyContent: 'center' }]}
      >
        <Text variant="label" color="error">
          {t('settings.cloud.deleteAccount')}
        </Text>
      </Pressable>
    </View>
  );
}

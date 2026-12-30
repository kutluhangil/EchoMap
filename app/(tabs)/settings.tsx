import { useState } from 'react';
import Constants from 'expo-constants';
import { Download, ExternalLink } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Linking, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CloudSection } from '@/components/settings/CloudSection';
import {
  SettingsField,
  SettingsRow,
  SettingsSection,
  settingsStyles,
} from '@/components/settings/SettingsSection';
import { Button, Pressable, Segmented, Text, type SegmentedOption } from '@/components/ui';
import { links } from '@/lib/links';
import { report } from '@/lib/observability/report';
import { exportEchoes } from '@/lib/storage/export';
import { useEchoStore } from '@/store/useEchoStore';
import {
  useSettingsStore,
  type LanguagePreference,
  type ThemePreference,
} from '@/store/useSettingsStore';
import { toast } from '@/store/useToastStore';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Preferences: theme and language (both persisted, both applied live), the
 * optional cloud backup, and an about block. Kept deliberately short — the app
 * has few knobs.
 */
export default function SettingsScreen() {
  const { colors, space } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const theme = useSettingsStore((s) => s.theme);
  const language = useSettingsStore((s) => s.language);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const setLanguage = useSettingsStore((s) => s.setLanguage);
  const echoCount = useEchoStore((s) => s.echoes.length);
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    if (echoCount === 0) {
      toast.info(t('settings.backup.empty'));
      return;
    }
    setExporting(true);
    try {
      const count = await exportEchoes({ dialogTitle: t('settings.backup.export') });
      if (count > 0) toast.success(t('settings.backup.done'));
      else toast.info(t('settings.backup.empty'));
    } catch (error) {
      report(error, { scope: 'exportEchoes' });
      toast.error(t('settings.backup.failed'));
    } finally {
      setExporting(false);
    }
  };

  const themeOptions: SegmentedOption<ThemePreference>[] = [
    { value: 'system', label: t('settings.themeSystem') },
    { value: 'light', label: t('settings.themeLight') },
    { value: 'dark', label: t('settings.themeDark') },
  ];
  const languageOptions: SegmentedOption<LanguagePreference>[] = [
    { value: 'system', label: t('settings.languageSystem') },
    { value: 'tr', label: t('settings.languageTr') },
    { value: 'en', label: t('settings.languageEn') },
  ];

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        paddingTop: insets.top + space.lg,
        paddingHorizontal: space.lg,
        paddingBottom: insets.bottom + space.xxl,
        gap: space.xl,
      }}
    >
      <Text variant="hero">{t('settings.title')}</Text>

      <SettingsSection title={t('settings.appearance')}>
        <SettingsField label={t('settings.theme')}>
          <Segmented
            options={themeOptions}
            value={theme}
            onChange={setTheme}
            accessibilityLabel={t('settings.theme')}
          />
        </SettingsField>
        <SettingsField label={t('settings.language')}>
          <Segmented
            options={languageOptions}
            value={language}
            onChange={setLanguage}
            accessibilityLabel={t('settings.language')}
          />
        </SettingsField>
      </SettingsSection>

      <SettingsSection title={t('settings.backup.title')}>
        <View style={{ gap: space.md }}>
          <Text variant="caption" color="textMuted">
            {t('settings.backup.description')}
          </Text>
          <Button
            label={exporting ? t('settings.backup.exporting') : t('settings.backup.export')}
            variant="secondary"
            icon={<Download color={colors.text} size={16} strokeWidth={1.5} />}
            onPress={() => void handleExport()}
            loading={exporting}
            disabled={echoCount === 0}
            fullWidth
          />
        </View>
      </SettingsSection>

      <CloudSection />

      <SettingsSection title={t('settings.about')}>
        <Pressable
          accessibilityRole="link"
          onPress={() => void Linking.openURL(links.privacyPolicy)}
          style={settingsStyles.row}
        >
          <Text variant="bodyMedium">{t('settings.privacyPolicy')}</Text>
          <ExternalLink color={colors.textMuted} size={18} strokeWidth={1.5} />
        </Pressable>
        <SettingsRow label={t('settings.version')}>
          <Text variant="data" color="textMuted">
            {Constants.expoConfig?.version ?? '—'}
          </Text>
        </SettingsRow>
      </SettingsSection>
    </ScrollView>
  );
}

import { type ReactNode } from 'react';
import Constants from 'expo-constants';
import { ExternalLink } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable, Segmented, Text, type SegmentedOption } from '@/components/ui';
import { links } from '@/lib/links';
import {
  useSettingsStore,
  type LanguagePreference,
  type ThemePreference,
} from '@/store/useSettingsStore';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Preferences: theme and language (both persisted, both applied live), plus
 * an about block. Kept deliberately short — the app has few knobs.
 */
export default function SettingsScreen() {
  const { colors, space } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const theme = useSettingsStore((s) => s.theme);
  const language = useSettingsStore((s) => s.language);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const setLanguage = useSettingsStore((s) => s.setLanguage);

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
      contentContainerStyle={{
        paddingTop: insets.top + space.lg,
        paddingHorizontal: space.lg,
        paddingBottom: insets.bottom + space.xxl,
        gap: space.xl,
      }}
    >
      <Text variant="hero">{t('settings.title')}</Text>

      <Section title={t('settings.appearance')}>
        <Setting label={t('settings.theme')}>
          <Segmented
            options={themeOptions}
            value={theme}
            onChange={setTheme}
            accessibilityLabel={t('settings.theme')}
          />
        </Setting>
        <Setting label={t('settings.language')}>
          <Segmented
            options={languageOptions}
            value={language}
            onChange={setLanguage}
            accessibilityLabel={t('settings.language')}
          />
        </Setting>
      </Section>

      <Section title={t('settings.about')}>
        <Pressable
          accessibilityRole="link"
          onPress={() => void Linking.openURL(links.privacyPolicy)}
          style={styles.row}
        >
          <Text variant="bodyMedium">{t('settings.privacyPolicy')}</Text>
          <ExternalLink color={colors.textMuted} size={18} strokeWidth={1.5} />
        </Pressable>
        <View style={styles.row}>
          <Text variant="bodyMedium">{t('settings.version')}</Text>
          <Text variant="data" color="textMuted">
            {Constants.expoConfig?.version ?? '—'}
          </Text>
        </View>
      </Section>
    </ScrollView>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const { colors, radius, space } = useTheme();
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="label" color="textMuted" accessibilityRole="header">
        {title}
      </Text>
      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radius.lg,
            padding: space.lg,
            gap: space.lg,
          },
        ]}
      >
        {children}
      </View>
    </View>
  );
}

function Setting({ label, children }: { label: string; children: ReactNode }) {
  const { space } = useTheme();
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="bodyMedium">{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1 },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});

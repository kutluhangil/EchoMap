import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

/** A titled card grouping related settings. */
export function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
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

/** A labeled control stacked under its label. */
export function SettingsField({ label, children }: { label: string; children: ReactNode }) {
  const { space } = useTheme();
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="bodyMedium">{label}</Text>
      {children}
    </View>
  );
}

/** A label on the left with a value or affordance on the right. */
export function SettingsRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={settingsStyles.row}>
      <Text variant="bodyMedium">{label}</Text>
      {children}
    </View>
  );
}

export const settingsStyles = StyleSheet.create({
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
});

const styles = StyleSheet.create({
  card: { borderWidth: 1 },
});

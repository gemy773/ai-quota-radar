import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useApp } from '../context/AppContext';
import { colors, radius } from '../theme/colors';
import { DataSource } from '../types';

export const SourceBadge: React.FC<{ source: DataSource }> = ({ source }) => {
  const { t } = useApp();

  const meta = {
    gmail_oauth: {
      label: t.srcGmail,
      bg: colors.primarySoft,
      border: colors.primaryBorder,
      text: colors.primary,
    },
    live_api: {
      label: t.srcApi,
      bg: colors.cyanSoft,
      border: colors.cyanBorder,
      text: colors.cyan,
    },
    manual: {
      label: t.srcManual,
      bg: 'rgba(148,163,184,0.14)',
      border: 'rgba(148,163,184,0.32)',
      text: colors.textSecondary,
    },
    demo: {
      label: t.srcDemo,
      bg: colors.violetSoft,
      border: colors.violetBorder,
      text: colors.violet,
    },
  }[source];

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: meta.bg, borderColor: meta.border },
      ]}
    >
      <Text style={[styles.text, { color: meta.text }]}>{meta.label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  text: {
    fontSize: 10,
    fontWeight: '600',
  },
});

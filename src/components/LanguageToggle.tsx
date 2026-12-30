import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../context/AppContext';
import { colors, radius } from '../theme/colors';

export const LanguageToggle: React.FC = () => {
  const { lang, toggleLanguage } = useApp();

  return (
    <Pressable
      onPress={toggleLanguage}
      style={({ pressed }) => [styles.container, pressed && { opacity: 0.8 }]}
      accessibilityRole="button"
      accessibilityLabel="Switch language"
    >
      <View style={[styles.pill, lang === 'ar' && styles.activePill]}>
        <Text style={[styles.label, lang === 'ar' && styles.activeLabel]}>
          عربي
        </Text>
      </View>
      <View style={[styles.pill, lang === 'en' && styles.activePill]}>
        <Text style={[styles.label, lang === 'en' && styles.activeLabel]}>
          EN
        </Text>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 2,
    gap: 2,
  },
  pill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  activePill: {
    backgroundColor: colors.primary,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  activeLabel: {
    color: colors.textInverse,
  },
});

import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { LanguageToggle } from '../components/LanguageToggle';
import { useApp } from '../context/AppContext';
import { getSecureStorageBackendName } from '../services/secureStorage';
import { colors, radius } from '../theme/colors';
import { CurrencyCode } from '../types';

const CURRENCIES: CurrencyCode[] = ['USD', 'EGP', 'EUR', 'SAR'];
const LEAD_OPTIONS = [1, 3, 7];

export const SettingsScreen: React.FC = () => {
  const {
    settings,
    subscriptions,
    updateSettings,
    toggleDemoMode,
    wipeEverything,
    lang,
    isRTL,
    t,
  } = useApp();

  const rowDir = isRTL ? 'row-reverse' : 'row';
  const alignText = isRTL ? 'right' : 'left';
  const [exportPreview, setExportPreview] = useState<string | null>(null);

  const toggleLeadDay = async (day: number) => {
    const exists = settings.reminderLeadDays.includes(day);
    const next = exists
      ? settings.reminderLeadDays.filter((d) => d !== day)
      : [...settings.reminderLeadDays, day].sort((a, b) => b - a);
    if (next.length === 0) return;
    await updateSettings({ reminderLeadDays: next });
  };

  const handleExportPreview = () => {
    const safeReport = {
      exportedAt: new Date().toISOString(),
      note: 'Zero secrets, OAuth tokens, or API keys included.',
      currency: settings.defaultCurrency,
      subscriptions: subscriptions.map((s) => ({
        name: s.name,
        plan: s.planName,
        price: s.price,
        currency: s.currency,
        billingCycle: s.billingCycle,
        nextRenewalAt: s.nextRenewalAt,
        quotaWindows: s.quotaWindows.map((q) => ({
          label: q.labelEn,
          used: q.used,
          limit: q.limit,
          unit: q.unit,
          resetCycle: q.resetCycle,
        })),
      })),
    };
    setExportPreview((prev) =>
      prev ? null : JSON.stringify(safeReport, null, 2)
    );
  };

  const handleWipe = () => {
    Alert.alert(t.wipeConfirmTitle, t.wipeConfirmDesc, [
      { text: t.cancel, style: 'cancel' },
      {
        text: t.confirm,
        style: 'destructive',
        onPress: () => {
          wipeEverything();
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.title, { textAlign: alignText }]}>
        {t.settingsTitle}
      </Text>

      {/* Preferences */}
      <View style={styles.card}>
        <View style={[styles.row, { flexDirection: rowDir }]}>
          <Text style={styles.rowLabel}>{t.languageLabel}</Text>
          <LanguageToggle />
        </View>

        <View style={styles.divider} />

        <Text style={[styles.rowLabel, { textAlign: alignText }]}>
          {t.currencyLabel}
        </Text>
        <View style={[styles.chipsRow, { flexDirection: rowDir }]}>
          {CURRENCIES.map((cur) => {
            const active = settings.defaultCurrency === cur;
            return (
              <Pressable
                key={cur}
                onPress={() => updateSettings({ defaultCurrency: cur })}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text
                  style={[styles.chipText, active && styles.chipTextActive]}
                >
                  {cur}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.divider} />

        <View style={[styles.row, { flexDirection: rowDir }]}>
          <Text style={styles.rowLabel}>{t.notificationsLabel}</Text>
          <Switch
            value={settings.notificationsEnabled}
            onValueChange={(val) =>
              updateSettings({ notificationsEnabled: val })
            }
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor={colors.textPrimary}
          />
        </View>

        <Text style={[styles.subLabel, { textAlign: alignText }]}>
          {t.leadDaysLabel}
        </Text>
        <View style={[styles.chipsRow, { flexDirection: rowDir }]}>
          {LEAD_OPTIONS.map((d) => {
            const active = settings.reminderLeadDays.includes(d);
            return (
              <Pressable
                key={d}
                onPress={() => toggleLeadDay(d)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text
                  style={[styles.chipText, active && styles.chipTextActive]}
                >
                  {d} {lang === 'ar' ? t.daysShort : 'd'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.divider} />

        <View style={[styles.row, { flexDirection: rowDir }]}>
          <Text style={styles.rowLabel}>{t.demoModeLabel}</Text>
          <Switch
            value={settings.demoMode}
            onValueChange={toggleDemoMode}
            trackColor={{ false: colors.border, true: colors.violet }}
            thumbColor={colors.textPrimary}
          />
        </View>
      </View>

      {/* Security Vault Card */}
      <View style={styles.vaultCard}>
        <View style={[styles.vaultHead, { flexDirection: rowDir }]}>
          <Ionicons name="shield-checkmark" size={19} color={colors.primary} />
          <Text style={[styles.vaultTitle, { textAlign: alignText }]}>
            {t.vaultTitle}
          </Text>
        </View>
        <View style={[styles.row, { flexDirection: rowDir }]}>
          <Text style={styles.subLabel}>{t.vaultBackend}</Text>
          <Text style={styles.vaultValue}>{getSecureStorageBackendName()}</Text>
        </View>
        <Text style={[styles.vaultNote, { textAlign: alignText }]}>
          {lang === 'ar'
            ? 'لا يوجد أي سيرفر خارجي في التطبيق. كل اتصالات Gmail OAuth وAPI Keys تتم مباشرة من جهازك (TLS).'
            : 'Zero backend servers. All Gmail OAuth and API quota calls execute directly from your device over TLS.'}
        </Text>
      </View>

      {/* Export + Wipe */}
      <Pressable onPress={handleExportPreview} style={styles.secondaryBtn}>
        <Ionicons name="code-download-outline" size={17} color={colors.cyan} />
        <Text style={styles.secondaryBtnText}>{t.exportJsonBtn}</Text>
      </Pressable>

      {exportPreview && (
        <View style={styles.codeCard}>
          <Text selectable style={styles.codeText}>
            {exportPreview}
          </Text>
        </View>
      )}

      <Pressable onPress={handleWipe} style={styles.dangerBtn}>
        <Ionicons name="trash-outline" size={17} color={colors.danger} />
        <Text style={styles.dangerBtnText}>{t.wipeAllBtn}</Text>
      </Pressable>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 30, gap: 14 },
  title: { fontSize: 22, fontWeight: '800', color: colors.textPrimary },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 15,
    gap: 11,
  },
  row: { justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  rowLabel: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  subLabel: { fontSize: 12, color: colors.textSecondary },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 2 },
  chipsRow: { flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryBorder,
  },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  chipTextActive: { color: colors.primary, fontWeight: '700' },
  vaultCard: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryBorder,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: 14,
    gap: 8,
  },
  vaultHead: { alignItems: 'center', gap: 8 },
  vaultTitle: { fontSize: 14, fontWeight: '800', color: colors.primary, flex: 1 },
  vaultValue: { fontSize: 11, fontWeight: '700', color: colors.textPrimary },
  vaultNote: { fontSize: 12, color: colors.textSecondary, lineHeight: 18 },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.cyanSoft,
    borderColor: colors.cyanBorder,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: 12,
  },
  secondaryBtnText: { fontSize: 13, fontWeight: '700', color: colors.cyan },
  codeCard: {
    backgroundColor: colors.bgElevated,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
  },
  codeText: { fontSize: 10, color: colors.textSecondary, fontFamily: 'monospace' },
  dangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: 12,
  },
  dangerBtnText: { fontSize: 13, fontWeight: '700', color: colors.danger },
});

import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LanguageToggle } from '../components/LanguageToggle';
import { ToolCard } from '../components/ToolCard';
import { useApp } from '../context/AppContext';
import {
  computeTotalMonthlySpend,
  daysUntil,
  formatCurrency,
  getPrimaryQuotaWindow,
  getQuotaRatio,
} from '../services/quotaMath';
import { colors, radius } from '../theme/colors';
import { AISubscription, ScreenName } from '../types';

type FilterMode = 'all' | 'renewing' | 'low_quota' | 'live_api';

interface DashboardScreenProps {
  onSelectTool: (sub: AISubscription) => void;
  onOpenAddModal: () => void;
  onNavigate: (screen: ScreenName) => void;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  onSelectTool,
  onOpenAddModal,
  onNavigate,
}) => {
  const { subscriptions, settings, lang, isRTL, t } = useApp();
  const [filter, setFilter] = useState<FilterMode>('all');
  const rowDir = isRTL ? 'row-reverse' : 'row';
  const alignText = isRTL ? 'right' : 'left';

  const stats = useMemo(() => {
    const active = subscriptions.filter(
      (s) => s.status === 'active' || s.status === 'trial'
    );
    const monthlySpend = computeTotalMonthlySpend(
      subscriptions,
      settings.defaultCurrency
    );
    const renewingSoon = active.filter(
      (s) => s.billingCycle !== 'payg' && daysUntil(s.nextRenewalAt) <= 7
    );
    const urgent = active.filter(
      (s) => s.billingCycle !== 'payg' && daysUntil(s.nextRenewalAt) <= 3
    );
    const lowQuota = active.filter((s) => {
      const p = getPrimaryQuotaWindow(s);
      return p && p.limit !== null && getQuotaRatio(p) >= 0.7;
    });
    return {
      activeCount: active.length,
      monthlySpend,
      renewingSoonCount: renewingSoon.length,
      urgentCount: urgent.length,
      lowQuotaCount: lowQuota.length,
    };
  }, [settings.defaultCurrency, subscriptions]);

  const filteredSubs = useMemo(() => {
    const sorted = [...subscriptions].sort(
      (a, b) => daysUntil(a.nextRenewalAt) - daysUntil(b.nextRenewalAt)
    );
    switch (filter) {
      case 'renewing':
        return sorted.filter(
          (s) => s.billingCycle !== 'payg' && daysUntil(s.nextRenewalAt) <= 7
        );
      case 'low_quota':
        return sorted.filter((s) => {
          const p = getPrimaryQuotaWindow(s);
          return p && p.limit !== null && getQuotaRatio(p) >= 0.7;
        });
      case 'live_api':
        return sorted.filter((s) => s.sources.includes('live_api'));
      case 'all':
      default:
        return sorted;
    }
  }, [filter, subscriptions]);

  const filters: { id: FilterMode; label: string }[] = [
    { id: 'all', label: `${t.filterAll} (${subscriptions.length})` },
    { id: 'renewing', label: `${t.filterRenewing} (${stats.renewingSoonCount})` },
    { id: 'low_quota', label: `${t.filterLowQuota} (${stats.lowQuotaCount})` },
    { id: 'live_api', label: t.filterLiveApi },
  ];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={[styles.header, { flexDirection: rowDir }]}>
        <View style={styles.headerText}>
          <View style={[styles.brandRow, { flexDirection: rowDir }]}>
            <View style={styles.logoDot} />
            <Text style={styles.appTitle}>{t.appName}</Text>
          </View>
          <Text style={[styles.tagline, { textAlign: alignText }]}>
            {t.tagline}
          </Text>
        </View>
        <LanguageToggle />
      </View>

      {/* Security Pill */}
      <View style={[styles.trustStrip, { flexDirection: rowDir }]}>
        <Ionicons name="shield-checkmark" size={14} color={colors.primary} />
        <Text style={styles.trustText}>{t.secureBadge}</Text>
      </View>

      {/* Demo Banner */}
      {settings.demoMode && (
        <Pressable
          onPress={() => onNavigate('gmail')}
          style={[styles.demoBanner, { flexDirection: rowDir }]}
        >
          <Ionicons name="sparkles-outline" size={15} color={colors.violet} />
          <Text style={[styles.demoText, { textAlign: alignText }]}>
            {t.demoBanner}
          </Text>
          <Ionicons
            name={isRTL ? 'chevron-back' : 'chevron-forward'}
            size={15}
            color={colors.violet}
          />
        </Pressable>
      )}

      {/* Hero Summary Card */}
      <View style={styles.heroCard}>
        <View style={[styles.heroTop, { flexDirection: rowDir }]}>
          <View>
            <Text style={[styles.heroLabel, { textAlign: alignText }]}>
              {t.monthlySpend}
            </Text>
            <Text style={[styles.heroValue, { textAlign: alignText }]}>
              {formatCurrency(stats.monthlySpend, settings.defaultCurrency)}
              <Text style={styles.heroUnit}>
                {lang === 'ar' ? ' / شهر' : ' / mo'}
              </Text>
            </Text>
          </View>
          <View style={styles.heroActions}>
            <Pressable
              onPress={() => onNavigate('gmail')}
              style={({ pressed }) => [
                styles.primaryBtn,
                pressed && { opacity: 0.85 },
              ]}
            >
              <Ionicons name="mail-outline" size={15} color={colors.textInverse} />
              <Text style={styles.primaryBtnText}>{t.scanGmailQuick}</Text>
            </Pressable>
            <Pressable
              onPress={onOpenAddModal}
              style={({ pressed }) => [
                styles.secondaryBtn,
                pressed && { opacity: 0.85 },
              ]}
            >
              <Ionicons name="add" size={16} color={colors.textPrimary} />
              <Text style={styles.secondaryBtnText}>{t.addTool}</Text>
            </Pressable>
          </View>
        </View>

        <View style={[styles.kpiRow, { flexDirection: rowDir }]}>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiNum}>{stats.activeCount}</Text>
            <Text style={styles.kpiLabel}>{t.activeTools}</Text>
          </View>
          <View style={styles.kpiDivider} />
          <View style={styles.kpiBox}>
            <Text
              style={[
                styles.kpiNum,
                stats.renewingSoonCount > 0 && { color: colors.amber },
              ]}
            >
              {stats.renewingSoonCount}
            </Text>
            <Text style={styles.kpiLabel}>{t.renewingSoon}</Text>
          </View>
          <View style={styles.kpiDivider} />
          <View style={styles.kpiBox}>
            <Text
              style={[
                styles.kpiNum,
                stats.lowQuotaCount > 0 && { color: colors.danger },
              ]}
            >
              {stats.lowQuotaCount}
            </Text>
            <Text style={styles.kpiLabel}>{t.lowQuota}</Text>
          </View>
        </View>
      </View>

      {/* Urgent Renewal Alert */}
      {stats.urgentCount > 0 && (
        <Pressable
          onPress={() => onNavigate('renewals')}
          style={[styles.urgentBanner, { flexDirection: rowDir }]}
        >
          <Ionicons name="alert-circle" size={18} color={colors.danger} />
          <Text style={[styles.urgentText, { textAlign: alignText }]}>
            {t.urgentRenewalsTitle}:{' '}
            <Text style={{ fontWeight: '800' }}>{stats.urgentCount}</Text>
          </Text>
          <Ionicons
            name={isRTL ? 'chevron-back' : 'chevron-forward'}
            size={16}
            color={colors.danger}
          />
        </Pressable>
      )}

      {/* Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[
          styles.chipsRow,
          { flexDirection: rowDir },
        ]}
      >
        {filters.map((f) => {
          const active = filter === f.id;
          return (
            <Pressable
              key={f.id}
              onPress={() => setFilter(f.id)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {f.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Tool Cards */}
      {filteredSubs.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons name="planet-outline" size={38} color={colors.textMuted} />
          <Text style={styles.emptyTitle}>
            {subscriptions.length === 0 ? t.noToolsYet : t.noToolsMatch}
          </Text>
          {subscriptions.length === 0 && (
            <Text style={styles.emptyDesc}>{t.noToolsYetDesc}</Text>
          )}
          <Pressable
            onPress={subscriptions.length === 0 ? () => onNavigate('gmail') : () => setFilter('all')}
            style={styles.emptyBtn}
          >
            <Text style={styles.emptyBtnText}>
              {subscriptions.length === 0 ? t.scanGmailQuick : t.filterAll}
            </Text>
          </Pressable>
        </View>
      ) : (
        filteredSubs.map((sub) => (
          <ToolCard
            key={sub.id}
            subscription={sub}
            onPress={() => onSelectTool(sub)}
          />
        ))
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: 16,
    paddingBottom: 28,
  },
  header: {
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  brandRow: {
    alignItems: 'center',
    gap: 8,
  },
  logoDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  appTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.3,
  },
  tagline: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  trustStrip: {
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryBorder,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginBottom: 10,
  },
  trustText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  demoBanner: {
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.violetSoft,
    borderColor: colors.violetBorder,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 12,
  },
  demoText: {
    flex: 1,
    fontSize: 12,
    color: colors.violet,
    fontWeight: '600',
  },
  heroCard: {
    backgroundColor: colors.bgElevated,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    padding: 16,
    marginBottom: 12,
    gap: 14,
  },
  heroTop: {
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  heroLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  heroValue: {
    fontSize: 29,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  heroUnit: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textMuted,
  },
  heroActions: {
    gap: 8,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
  },
  primaryBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textInverse,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.md,
  },
  secondaryBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  kpiRow: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 10,
    alignItems: 'center',
  },
  kpiBox: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  kpiNum: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  kpiLabel: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  kpiDivider: {
    width: 1,
    height: 28,
    backgroundColor: colors.border,
  },
  urgentBanner: {
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  urgentText: {
    flex: 1,
    fontSize: 13,
    color: colors.danger,
    fontWeight: '600',
  },
  chipsRow: {
    gap: 8,
    paddingBottom: 12,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryBorder,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 28,
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyBtn: {
    marginTop: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: radius.md,
  },
  emptyBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textInverse,
  },
});

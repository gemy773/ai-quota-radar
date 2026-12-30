import { Ionicons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../context/AppContext';
import { getBillingCycleLabel } from '../i18n/translations';
import {
  computeTotalMonthlySpend,
  daysUntil,
  formatCurrency,
  formatShortDate,
} from '../services/quotaMath';
import { colors, radius } from '../theme/colors';
import { AISubscription } from '../types';

export const RenewalsScreen: React.FC<{
  onSelectTool: (sub: AISubscription) => void;
}> = ({ onSelectTool }) => {
  const { subscriptions, settings, lang, isRTL, t } = useApp();
  const rowDir = isRTL ? 'row-reverse' : 'row';
  const alignText = isRTL ? 'right' : 'left';

  const monthlySpend = useMemo(
    () => computeTotalMonthlySpend(subscriptions, settings.defaultCurrency),
    [settings.defaultCurrency, subscriptions]
  );

  const grouped = useMemo(() => {
    const recurring = subscriptions
      .filter((s) => s.billingCycle !== 'payg' && s.billingCycle !== 'free')
      .sort((a, b) => daysUntil(a.nextRenewalAt) - daysUntil(b.nextRenewalAt));

    return {
      week: recurring.filter((s) => daysUntil(s.nextRenewalAt) <= 7),
      month: recurring.filter(
        (s) => daysUntil(s.nextRenewalAt) > 7 && daysUntil(s.nextRenewalAt) <= 31
      ),
      later: recurring.filter((s) => daysUntil(s.nextRenewalAt) > 31),
      payg: subscriptions.filter((s) => s.billingCycle === 'payg'),
    };
  }, [subscriptions]);

  const renderGroup = (
    title: string,
    items: AISubscription[],
    accent: string
  ) => (
    <View style={styles.section}>
      <View style={[styles.sectionHead, { flexDirection: rowDir }]}>
        <View style={[styles.dot, { backgroundColor: accent }]} />
        <Text style={[styles.sectionTitle, { textAlign: alignText }]}>
          {title}
        </Text>
        <Text style={styles.sectionCount}>{items.length}</Text>
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyRow}>
          <Text style={styles.emptyText}>{t.noRenewalsHere}</Text>
        </View>
      ) : (
        items.map((sub) => {
          const days = daysUntil(sub.nextRenewalAt);
          return (
            <Pressable
              key={sub.id}
              onPress={() => onSelectTool(sub)}
              style={[styles.itemRow, { flexDirection: rowDir }]}
            >
              <View
                style={[
                  styles.badge,
                  { backgroundColor: `${sub.accentColor}22`, borderColor: `${sub.accentColor}66` },
                ]}
              >
                <Text style={[styles.badgeText, { color: sub.accentColor }]}>
                  {sub.badgeText}
                </Text>
              </View>
              <View style={styles.itemMid}>
                <Text style={[styles.itemName, { textAlign: alignText }]}>
                  {sub.name}{' '}
                  <Text style={styles.itemPlan}>({sub.planName})</Text>
                </Text>
                <Text style={[styles.itemDate, { textAlign: alignText }]}>
                  {sub.billingCycle === 'payg'
                    ? getBillingCycleLabel('payg', lang)
                    : `${formatShortDate(sub.nextRenewalAt, lang)} • ${
                        sub.autoRenew ? t.autoRenewOn : t.autoRenewOff
                      }`}
                </Text>
              </View>
              <View style={styles.itemRight}>
                <Text style={styles.itemPrice}>
                  {formatCurrency(sub.price, sub.currency)}
                </Text>
                {sub.billingCycle !== 'payg' && (
                  <Text style={[styles.itemDays, { color: accent }]}>
                    {days <= 0
                      ? lang === 'ar'
                        ? 'اليوم'
                        : 'Today'
                      : lang === 'ar'
                      ? `بعد ${days} ي`
                      : `in ${days}d`}
                  </Text>
                )}
              </View>
            </Pressable>
          );
        })
      )}
    </View>
  );

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.title, { textAlign: alignText }]}>
        {t.renewalsTitle}
      </Text>

      <View style={styles.projectionCard}>
        <View style={[styles.projCol, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
          <Text style={styles.projLabel}>{t.monthlySpend}</Text>
          <Text style={styles.projVal}>
            {formatCurrency(monthlySpend, settings.defaultCurrency)}
          </Text>
        </View>
        <View style={styles.projSep} />
        <View style={[styles.projCol, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
          <Text style={styles.projLabel}>{t.annualProjection}</Text>
          <Text style={[styles.projVal, { color: colors.cyan }]}>
            {formatCurrency(monthlySpend * 12, settings.defaultCurrency)}
          </Text>
        </View>
      </View>

      {renderGroup(t.thisWeek, grouped.week, colors.danger)}
      {renderGroup(t.thisMonth, grouped.month, colors.amber)}
      {renderGroup(t.later, grouped.later, colors.primary)}
      {grouped.payg.length > 0 &&
        renderGroup(t.paygSection, grouped.payg, colors.cyan)}

      <View style={[styles.tipBox, { flexDirection: rowDir }]}>
        <Ionicons name="notifications-outline" size={16} color={colors.primary} />
        <Text style={[styles.tipText, { textAlign: alignText }]}>
          {lang === 'ar'
            ? `التنبيهات المحلية مفعلة قبل التجديد بـ ${settings.reminderLeadDays.join(' و ')} أيام.`
            : `Local reminders trigger ${settings.reminderLeadDays.join(' & ')} days before renewal.`}
        </Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 28, gap: 14 },
  title: { fontSize: 22, fontWeight: '800', color: colors.textPrimary },
  projectionCard: {
    flexDirection: 'row',
    backgroundColor: colors.bgElevated,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    padding: 16,
    alignItems: 'center',
  },
  projCol: { flex: 1, gap: 4 },
  projLabel: { fontSize: 12, color: colors.textSecondary },
  projVal: { fontSize: 22, fontWeight: '800', color: colors.primary },
  projSep: { width: 1, height: 38, backgroundColor: colors.border, marginHorizontal: 14 },
  section: { gap: 8 },
  sectionHead: { alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: colors.textPrimary, flex: 1 },
  sectionCount: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
    backgroundColor: colors.surface,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  emptyRow: {
    backgroundColor: colors.surfaceSoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    alignItems: 'center',
  },
  emptyText: { fontSize: 12, color: colors.textMuted },
  itemRow: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    alignItems: 'center',
    gap: 10,
  },
  badge: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeText: { fontSize: 12, fontWeight: '800' },
  itemMid: { flex: 1, gap: 2 },
  itemName: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  itemPlan: { fontSize: 12, fontWeight: '500', color: colors.textSecondary },
  itemDate: { fontSize: 11, color: colors.textMuted },
  itemRight: { alignItems: 'flex-end', gap: 2 },
  itemPrice: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  itemDays: { fontSize: 11, fontWeight: '700' },
  tipBox: {
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryBorder,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: 12,
  },
  tipText: { flex: 1, fontSize: 12, color: colors.primary, fontWeight: '600' },
});

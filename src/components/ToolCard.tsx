import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../context/AppContext';
import { getBillingCycleLabel, getResetCycleLabel } from '../i18n/translations';
import {
  daysUntil,
  formatCountdown,
  formatCurrency,
  formatNumberCompact,
  getPrimaryQuotaWindow,
  getQuotaRatio,
  getQuotaSeverity,
} from '../services/quotaMath';
import { colors, radius } from '../theme/colors';
import { AISubscription } from '../types';
import { QuotaRing } from './QuotaRing';
import { SourceBadge } from './SourceBadge';

interface ToolCardProps {
  subscription: AISubscription;
  onPress: () => void;
}

export const ToolCard: React.FC<ToolCardProps> = ({
  subscription,
  onPress,
}) => {
  const { lang, isRTL, t } = useApp();
  const primary = getPrimaryQuotaWindow(subscription);
  const ratio = primary ? getQuotaRatio(primary) : 0;
  const severity = getQuotaSeverity(ratio);
  const ringColor =
    severity === 'critical'
      ? colors.danger
      : severity === 'warn'
      ? colors.amber
      : colors.primary;

  const dueDays = daysUntil(subscription.nextRenewalAt);
  const isPayg = subscription.billingCycle === 'payg';
  const renewalUrgent = !isPayg && dueDays <= 3 && dueDays >= 0;
  const renewalSoon = !isPayg && dueDays <= 7 && dueDays > 3;

  const rowDir = isRTL ? 'row-reverse' : 'row';
  const alignText = isRTL ? 'right' : 'left';

  const remaining =
    primary && primary.limit !== null
      ? Math.max(0, primary.limit - primary.used)
      : null;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={[styles.topRow, { flexDirection: rowDir }]}>
        <View style={[styles.brandCluster, { flexDirection: rowDir }]}>
          <View
            style={[
              styles.badge,
              { backgroundColor: `${subscription.accentColor}22`, borderColor: `${subscription.accentColor}66` },
            ]}
          >
            <Text style={[styles.badgeText, { color: subscription.accentColor }]}>
              {subscription.badgeText}
            </Text>
          </View>
          <View style={styles.titleBlock}>
            <Text
              style={[styles.name, { textAlign: alignText }]}
              numberOfLines={1}
            >
              {subscription.name}
            </Text>
            <Text
              style={[styles.plan, { textAlign: alignText }]}
              numberOfLines={1}
            >
              {subscription.planName} • {formatCurrency(subscription.price, subscription.currency)} /{' '}
              {getBillingCycleLabel(subscription.billingCycle, lang)}
            </Text>
          </View>
        </View>

        {primary && primary.limit !== null ? (
          <QuotaRing ratio={ratio} color={ringColor} />
        ) : (
          <QuotaRing ratio={0.15} color={colors.cyan} label="∞" />
        )}
      </View>

      {primary ? (
        <View style={styles.quotaSection}>
          <View style={[styles.quotaLabelRow, { flexDirection: rowDir }]}>
            <Text style={styles.quotaName} numberOfLines={1}>
              {lang === 'ar' ? primary.labelAr : primary.labelEn}
            </Text>
            <Text style={[styles.quotaNumbers, { color: ringColor }]}>
              {primary.limit !== null
                ? `${formatNumberCompact(primary.used)} / ${formatNumberCompact(primary.limit)} ${primary.unit}`
                : t.unlimited}
            </Text>
          </View>

          {primary.limit !== null && (
            <View style={styles.barTrack}>
              <View
                style={[
                  styles.barFill,
                  {
                    width: `${Math.max(2, Math.round(ratio * 100))}%`,
                    backgroundColor: ringColor,
                    alignSelf: isRTL ? 'flex-end' : 'flex-start',
                  },
                ]}
              />
            </View>
          )}

          <View style={[styles.metaRow, { flexDirection: rowDir }]}>
            <View style={[styles.metaItem, { flexDirection: rowDir }]}>
              <Ionicons name="refresh-outline" size={13} color={colors.textMuted} />
              <Text style={styles.metaText}>
                {getResetCycleLabel(primary.resetCycle, lang)} •{' '}
                {formatCountdown(primary.nextResetAt, lang)}
              </Text>
            </View>
            {remaining !== null && (
              <Text style={styles.remainingText}>
                {t.remaining}: {formatNumberCompact(remaining)} {primary.unit}
              </Text>
            )}
          </View>
        </View>
      ) : null}

      <View style={[styles.footerRow, { flexDirection: rowDir }]}>
        <View style={[styles.badgesWrap, { flexDirection: rowDir }]}>
          {subscription.sources.slice(0, 2).map((src) => (
            <SourceBadge key={src} source={src} />
          ))}
        </View>

        <View
          style={[
            styles.renewalChip,
            { flexDirection: rowDir },
            renewalUrgent && styles.renewalUrgent,
            renewalSoon && styles.renewalSoon,
          ]}
        >
          <Ionicons
            name={isPayg ? 'wallet-outline' : 'calendar-outline'}
            size={12}
            color={
              renewalUrgent
                ? colors.danger
                : renewalSoon
                ? colors.amber
                : colors.textSecondary
            }
          />
          <Text
            style={[
              styles.renewalText,
              renewalUrgent && { color: colors.danger },
              renewalSoon && { color: colors.amber },
            ]}
          >
            {isPayg
              ? lang === 'ar'
                ? 'رصيد متجدد يدويًا'
                : 'Pay-As-You-Go'
              : `${t.renewsLabel}: ${
                  dueDays <= 0
                    ? lang === 'ar'
                      ? 'اليوم'
                      : 'Today'
                    : lang === 'ar'
                    ? `${dueDays} ي`
                    : `${dueDays}d`
                }`}
          </Text>
        </View>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 15,
    marginBottom: 12,
    gap: 12,
  },
  cardPressed: {
    backgroundColor: colors.surfaceHover,
    transform: [{ scale: 0.992 }],
  },
  topRow: {
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  brandCluster: {
    flex: 1,
    alignItems: 'center',
    gap: 12,
  },
  badge: {
    width: 44,
    height: 44,
    borderRadius: 13,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  plan: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  quotaSection: {
    backgroundColor: colors.surfaceSoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
    gap: 7,
  },
  quotaLabelRow: {
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  quotaName: {
    fontSize: 12,
    color: colors.textSecondary,
    flex: 1,
  },
  quotaNumbers: {
    fontSize: 12,
    fontWeight: '700',
  },
  barTrack: {
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  barFill: {
    height: 6,
    borderRadius: radius.pill,
  },
  metaRow: {
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  metaItem: {
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 11,
    color: colors.textMuted,
  },
  remainingText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  footerRow: {
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  badgesWrap: {
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    flex: 1,
  },
  renewalChip: {
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  renewalUrgent: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
  },
  renewalSoon: {
    backgroundColor: colors.amberSoft,
    borderColor: colors.amberBorder,
  },
  renewalText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
});

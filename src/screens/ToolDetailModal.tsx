import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { QuotaRing } from '../components/QuotaRing';
import { SourceBadge } from '../components/SourceBadge';
import { useApp } from '../context/AppContext';
import { getCatalogTool } from '../data/aiCatalog';
import { getBillingCycleLabel, getResetCycleLabel } from '../i18n/translations';
import {
  formatCountdown,
  formatCurrency,
  formatNumberCompact,
  formatShortDate,
  getQuotaRatio,
  getQuotaSeverity,
} from '../services/quotaMath';
import { colors, radius } from '../theme/colors';
import { AISubscription } from '../types';

interface ToolDetailModalProps {
  subscription: AISubscription | null;
  onClose: () => void;
}

export const ToolDetailModal: React.FC<ToolDetailModalProps> = ({
  subscription,
  onClose,
}) => {
  const {
    adjustQuotaUsage,
    resetQuotaWindow,
    addOrUpdateSubscription,
    deleteSubscription,
    syncExistingApiKey,
    apiStatuses,
    lang,
    isRTL,
    t,
  } = useApp();

  const [syncing, setSyncing] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  if (!subscription) return null;

  const rowDir = isRTL ? 'row-reverse' : 'row';
  const alignText = isRTL ? 'right' : 'left';
  const catalog = getCatalogTool(subscription.catalogId);
  const canLiveSync =
    subscription.liveApiProvider &&
    Boolean(apiStatuses[subscription.liveApiProvider]?.configured);

  const handleSync = async () => {
    if (!subscription.liveApiProvider) return;
    setSyncing(true);
    setSyncFeedback(null);
    try {
      const res = await syncExistingApiKey(subscription.liveApiProvider);
      setSyncFeedback(lang === 'ar' ? res.messageAr : res.messageEn);
    } finally {
      setSyncing(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      t.deleteTool,
      `${subscription.name} (${subscription.planName})`,
      [
        { text: t.cancel, style: 'cancel' },
        {
          text: t.deleteTool,
          style: 'destructive',
          onPress: async () => {
            await deleteSubscription(subscription.id);
            onClose();
          },
        },
      ]
    );
  };

  const stepForUnit = (unit: string, limit: number | null): number => {
    if (unit === 'USD') return 1;
    if (unit === 'chars') return 5000;
    if (limit && limit >= 500) return 50;
    if (limit && limit >= 100) return 10;
    return 1;
  };

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          {/* Header */}
          <View style={[styles.header, { flexDirection: rowDir }]}>
            <View style={[styles.brandRow, { flexDirection: rowDir }]}>
              <View
                style={[
                  styles.badge,
                  {
                    backgroundColor: `${subscription.accentColor}22`,
                    borderColor: `${subscription.accentColor}66`,
                  },
                ]}
              >
                <Text
                  style={[styles.badgeText, { color: subscription.accentColor }]}
                >
                  {subscription.badgeText}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { textAlign: alignText }]}>
                  {subscription.name}
                </Text>
                <Text style={[styles.subtitle, { textAlign: alignText }]}>
                  {subscription.vendor} • {subscription.planName}
                </Text>
              </View>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={colors.textPrimary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollBody}
          >
            {/* Sources */}
            <View style={[styles.sourcesRow, { flexDirection: rowDir }]}>
              {subscription.sources.map((src) => (
                <SourceBadge key={src} source={src} />
              ))}
            </View>

            {/* Hint */}
            {catalog && (
              <Text style={[styles.hintText, { textAlign: alignText }]}>
                {lang === 'ar' ? catalog.quotaHintAr : catalog.quotaHintEn}
              </Text>
            )}

            {/* Live Sync CTA */}
            {canLiveSync && (
              <Pressable
                onPress={handleSync}
                disabled={syncing}
                style={styles.syncBtn}
              >
                {syncing ? (
                  <ActivityIndicator size="small" color={colors.cyan} />
                ) : (
                  <Ionicons name="sync" size={16} color={colors.cyan} />
                )}
                <Text style={styles.syncBtnText}>{t.syncLiveQuota}</Text>
              </Pressable>
            )}
            {syncFeedback && (
              <Text style={[styles.syncFeedback, { textAlign: alignText }]}>
                {syncFeedback}
              </Text>
            )}

            {/* Quota Windows */}
            <Text style={[styles.sectionTitle, { textAlign: alignText }]}>
              {t.quotaWindowsTitle}
            </Text>

            {subscription.quotaWindows.map((q) => {
              const ratio = getQuotaRatio(q);
              const severity = getQuotaSeverity(ratio);
              const ringColor =
                severity === 'critical'
                  ? colors.danger
                  : severity === 'warn'
                  ? colors.amber
                  : colors.primary;
              const step = stepForUnit(q.unit, q.limit);

              return (
                <View key={q.id} style={styles.quotaCard}>
                  <View style={[styles.quotaHead, { flexDirection: rowDir }]}>
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={[styles.qTitle, { textAlign: alignText }]}>
                        {lang === 'ar' ? q.labelAr : q.labelEn}
                      </Text>
                      <Text style={[styles.qSub, { textAlign: alignText }]}>
                        {getResetCycleLabel(q.resetCycle, lang)} •{' '}
                        {formatCountdown(q.nextResetAt, lang)}
                      </Text>
                      <Text style={[styles.qNumbers, { color: ringColor, textAlign: alignText }]}>
                        {q.limit !== null
                          ? `${formatNumberCompact(q.used)} / ${formatNumberCompact(
                              q.limit
                            )} ${q.unit}`
                          : `${formatNumberCompact(q.used)} ${q.unit} (${t.unlimited})`}
                      </Text>
                    </View>
                    <QuotaRing
                      ratio={q.limit !== null ? ratio : 0.15}
                      color={q.limit !== null ? ringColor : colors.cyan}
                      size={58}
                      label={q.limit !== null ? undefined : '∞'}
                    />
                  </View>

                  <View style={[styles.controlsRow, { flexDirection: rowDir }]}>
                    <Pressable
                      onPress={() => adjustQuotaUsage(subscription.id, q.id, -step)}
                      style={styles.stepBtn}
                    >
                      <Text style={styles.stepBtnText}>-{step}</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => adjustQuotaUsage(subscription.id, q.id, step)}
                      style={[styles.stepBtn, styles.stepBtnPlus]}
                    >
                      <Text style={styles.stepBtnPlusText}>+{step}</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => resetQuotaWindow(subscription.id, q.id)}
                      style={styles.resetBtn}
                    >
                      <Ionicons
                        name="refresh-outline"
                        size={14}
                        color={colors.textSecondary}
                      />
                      <Text style={styles.resetBtnText}>{t.resetWindowNow}</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}

            {/* Billing Details */}
            <Text style={[styles.sectionTitle, { textAlign: alignText }]}>
              {t.billingInfoTitle}
            </Text>
            <View style={styles.infoCard}>
              <View style={[styles.infoRow, { flexDirection: rowDir }]}>
                <Text style={styles.infoKey}>{t.priceLabel}</Text>
                <Text style={styles.infoVal}>
                  {formatCurrency(subscription.price, subscription.currency)} /{' '}
                  {getBillingCycleLabel(subscription.billingCycle, lang)}
                </Text>
              </View>
              <View style={[styles.infoRow, { flexDirection: rowDir }]}>
                <Text style={styles.infoKey}>{t.nextRenewalLabel}</Text>
                <Text style={styles.infoVal}>
                  {subscription.billingCycle === 'payg'
                    ? '—'
                    : formatShortDate(subscription.nextRenewalAt, lang)}
                </Text>
              </View>
              <View style={[styles.infoRow, { flexDirection: rowDir }]}>
                <Text style={styles.infoKey}>{t.renewalAlerts}</Text>
                <Switch
                  value={subscription.alertsEnabled}
                  onValueChange={(val) =>
                    addOrUpdateSubscription({ ...subscription, alertsEnabled: val })
                  }
                  trackColor={{ false: colors.border, true: colors.primary }}
                  thumbColor={colors.textPrimary}
                />
              </View>
            </View>

            {/* Email Evidence */}
            {subscription.emailEvidence &&
              subscription.emailEvidence.length > 0 && (
                <>
                  <Text style={[styles.sectionTitle, { textAlign: alignText }]}>
                    {t.evidenceTitle}
                  </Text>
                  <View style={styles.infoCard}>
                    {subscription.emailEvidence.map((ev) => (
                      <View key={ev.messageId} style={styles.evRow}>
                        <Text style={[styles.evSubject, { textAlign: alignText }]}>
                          {ev.subject}
                        </Text>
                        <Text style={[styles.evMeta, { textAlign: alignText }]}>
                          {ev.sender} • {formatShortDate(ev.receivedAt, lang)}
                        </Text>
                      </View>
                    ))}
                  </View>
                </>
              )}

            <Pressable onPress={handleDelete} style={styles.deleteBtn}>
              <Ionicons name="trash-outline" size={16} color={colors.danger} />
              <Text style={styles.deleteBtnText}>{t.deleteTool}</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '90%',
    backgroundColor: colors.bgElevated,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: 1,
    borderColor: colors.borderStrong,
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 26,
  },
  header: {
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 10,
  },
  brandRow: { flex: 1, alignItems: 'center', gap: 12 },
  badge: {
    width: 44,
    height: 44,
    borderRadius: 13,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeText: { fontSize: 13, fontWeight: '800' },
  title: { fontSize: 19, fontWeight: '800', color: colors.textPrimary },
  subtitle: { fontSize: 12, color: colors.textSecondary },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollBody: { gap: 12, paddingBottom: 14 },
  sourcesRow: { flexWrap: 'wrap', gap: 6 },
  hintText: { fontSize: 12, color: colors.textSecondary, lineHeight: 18 },
  syncBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: colors.cyanSoft,
    borderColor: colors.cyanBorder,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: 10,
  },
  syncBtnText: { fontSize: 13, fontWeight: '700', color: colors.cyan },
  syncFeedback: { fontSize: 11, color: colors.cyan, fontWeight: '600' },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textSecondary,
    marginTop: 4,
  },
  quotaCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    gap: 10,
  },
  quotaHead: { justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  qTitle: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  qSub: { fontSize: 11, color: colors.textMuted },
  qNumbers: { fontSize: 13, fontWeight: '800' },
  controlsRow: { gap: 8, alignItems: 'center' },
  stepBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  stepBtnText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  stepBtnPlus: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryBorder,
  },
  stepBtnPlusText: { fontSize: 12, fontWeight: '800', color: colors.primary },
  resetBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  resetBtnText: { fontSize: 11, fontWeight: '600', color: colors.textSecondary },
  infoCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    gap: 10,
  },
  infoRow: { justifyContent: 'space-between', alignItems: 'center' },
  infoKey: { fontSize: 12, color: colors.textSecondary },
  infoVal: { fontSize: 13, fontWeight: '700', color: colors.textPrimary },
  evRow: { gap: 2 },
  evSubject: { fontSize: 12, fontWeight: '700', color: colors.textPrimary },
  evMeta: { fontSize: 10, color: colors.textMuted },
  deleteBtn: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: 11,
  },
  deleteBtnText: { fontSize: 13, fontWeight: '700', color: colors.danger },
});

import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { AI_CATALOG } from '../data/aiCatalog';
import { getBillingCycleLabel } from '../i18n/translations';
import { advanceRenewalDate, computeNextResetIso } from '../services/quotaMath';
import { colors, radius } from '../theme/colors';
import { AISubscription, BillingCycle, CatalogTool } from '../types';

interface AddToolModalProps {
  visible: boolean;
  onClose: () => void;
}

const CYCLES: BillingCycle[] = ['monthly', 'annual', 'weekly', 'payg', 'free'];

export const AddToolModal: React.FC<AddToolModalProps> = ({
  visible,
  onClose,
}) => {
  const { addOrUpdateSubscription, settings, lang, isRTL, t } = useApp();
  const rowDir = isRTL ? 'row-reverse' : 'row';
  const alignText = isRTL ? 'right' : 'left';

  const [selected, setSelected] = useState<CatalogTool | null>(AI_CATALOG[0]);
  const [name, setName] = useState(AI_CATALOG[0].name);
  const [planName, setPlanName] = useState(AI_CATALOG[0].defaultPlans[0].name);
  const [price, setPrice] = useState(String(AI_CATALOG[0].defaultPlans[0].price));
  const [cycle, setCycle] = useState<BillingCycle>(
    AI_CATALOG[0].defaultPlans[0].billingCycle
  );
  const [quotaLimit, setQuotaLimit] = useState(
    String(AI_CATALOG[0].defaultPlans[0].quotas[0]?.limit ?? '')
  );
  const [quotaUnit, setQuotaUnit] = useState(
    AI_CATALOG[0].defaultPlans[0].quotas[0]?.unit ?? 'credits'
  );

  const pickCatalog = (tool: CatalogTool) => {
    setSelected(tool);
    setName(tool.name);
    const p = tool.defaultPlans[0];
    setPlanName(p.name);
    setPrice(String(p.price));
    setCycle(p.billingCycle);
    setQuotaLimit(String(p.quotas[0]?.limit ?? ''));
    setQuotaUnit(p.quotas[0]?.unit ?? 'credits');
  };

  const handleSave = async () => {
    const cleanName = name.trim();
    if (!cleanName) return;

    const numericPrice = parseFloat(price) || 0;
    const numericLimit = quotaLimit.trim() ? parseFloat(quotaLimit) : null;
    const renewalIso = advanceRenewalDate(new Date().toISOString(), cycle);
    const id = `sub-${selected?.id ?? cleanName.toLowerCase().replace(/\W+/g, '-')}-${Date.now()}`;

    const newSub: AISubscription = {
      id,
      catalogId: selected?.id ?? null,
      name: cleanName,
      vendor: selected?.vendor ?? cleanName,
      category: selected?.category ?? 'llm',
      accentColor: selected?.accentColor ?? '#10B981',
      badgeText:
        selected?.badgeText ?? cleanName.slice(0, 2).toUpperCase(),
      planName: planName.trim() || 'Pro',
      status: 'active',
      price: numericPrice,
      currency: settings.defaultCurrency,
      billingCycle: cycle,
      nextRenewalAt: renewalIso,
      autoRenew: cycle !== 'payg' && cycle !== 'free',
      sources: ['manual'],
      liveApiProvider: selected?.liveApiProvider,
      quotaWindows: [
        {
          id: `${id}-q1`,
          labelAr: selected?.defaultPlans[0].quotas[0]?.labelAr ?? 'الكوتا الأساسية',
          labelEn: selected?.defaultPlans[0].quotas[0]?.labelEn ?? 'Primary Quota',
          unit: quotaUnit.trim() || 'credits',
          used: 0,
          limit: numericLimit !== null && Number.isFinite(numericLimit) ? numericLimit : null,
          resetCycle:
            cycle === 'payg'
              ? 'credits_never_expire'
              : selected?.defaultPlans[0].quotas[0]?.resetCycle ?? 'billing_cycle',
          nextResetAt: computeNextResetIso(
            cycle === 'payg' ? 'credits_never_expire' : 'billing_cycle',
            renewalIso
          ),
        },
      ],
      alertsEnabled: true,
      updatedAt: new Date().toISOString(),
    };

    await addOrUpdateSubscription(newSub);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={[styles.header, { flexDirection: rowDir }]}>
            <Text style={styles.title}>{t.addTool}</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={colors.textPrimary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.body}
          >
            <Text style={[styles.label, { textAlign: alignText }]}>
              {t.chooseCatalog}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.catalogRow}
            >
              {AI_CATALOG.map((tool) => {
                const active = selected?.id === tool.id;
                return (
                  <Pressable
                    key={tool.id}
                    onPress={() => pickCatalog(tool)}
                    style={[
                      styles.catalogChip,
                      active && {
                        borderColor: tool.accentColor,
                        backgroundColor: `${tool.accentColor}22`,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.catalogText,
                        active && { color: colors.textPrimary, fontWeight: '700' },
                      ]}
                    >
                      {tool.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={[styles.label, { textAlign: alignText }]}>
              {t.customToolName}
            </Text>
            <TextInput
              value={name}
              onChangeText={(txt) => {
                setName(txt);
                if (selected && txt !== selected.name) setSelected(null);
              }}
              style={styles.input}
              placeholder="e.g. Cursor, Claude, Groq..."
              placeholderTextColor={colors.textMuted}
            />

            <View style={[styles.twoCol, { flexDirection: rowDir }]}>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={[styles.label, { textAlign: alignText }]}>
                  {t.planLabel}
                </Text>
                <TextInput
                  value={planName}
                  onChangeText={setPlanName}
                  style={styles.input}
                  placeholder="Pro / Plus"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={[styles.label, { textAlign: alignText }]}>
                  {t.priceLabel} ({settings.defaultCurrency})
                </Text>
                <TextInput
                  value={price}
                  onChangeText={setPrice}
                  keyboardType="decimal-pad"
                  style={styles.input}
                  placeholder="20"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
            </View>

            <Text style={[styles.label, { textAlign: alignText }]}>
              {t.billingCycleLabel}
            </Text>
            <View style={[styles.chipsWrap, { flexDirection: rowDir }]}>
              {CYCLES.map((c) => {
                const active = cycle === c;
                return (
                  <Pressable
                    key={c}
                    onPress={() => setCycle(c)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                    >
                      {getBillingCycleLabel(c, lang)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={[styles.twoCol, { flexDirection: rowDir }]}>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={[styles.label, { textAlign: alignText }]}>
                  {t.quotaLimitLabel}
                </Text>
                <TextInput
                  value={quotaLimit}
                  onChangeText={setQuotaLimit}
                  keyboardType="decimal-pad"
                  style={styles.input}
                  placeholder="500 (empty = ∞)"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={[styles.label, { textAlign: alignText }]}>
                  {t.quotaUnitLabel}
                </Text>
                <TextInput
                  value={quotaUnit}
                  onChangeText={setQuotaUnit}
                  style={styles.input}
                  placeholder="msgs / credits / USD"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
            </View>

            <Pressable onPress={handleSave} style={styles.saveBtn}>
              <Text style={styles.saveBtnText}>{t.save}</Text>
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
    maxHeight: '88%',
    backgroundColor: colors.bgElevated,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: 1,
    borderColor: colors.borderStrong,
    padding: 16,
    paddingBottom: 28,
  },
  header: {
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: { fontSize: 19, fontWeight: '800', color: colors.textPrimary },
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
  body: { gap: 10, paddingBottom: 12 },
  label: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  catalogRow: { gap: 8, paddingBottom: 4 },
  catalogChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  catalogText: { fontSize: 12, color: colors.textSecondary },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.textPrimary,
    fontSize: 13,
  },
  twoCol: { gap: 10 },
  chipsWrap: { flexWrap: 'wrap', gap: 7 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryBorder,
  },
  chipText: { fontSize: 12, color: colors.textSecondary, fontWeight: '600' },
  chipTextActive: { color: colors.primary, fontWeight: '700' },
  saveBtn: {
    marginTop: 8,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 13,
    alignItems: 'center',
  },
  saveBtnText: { fontSize: 14, fontWeight: '800', color: colors.textInverse },
});

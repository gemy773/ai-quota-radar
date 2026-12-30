import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { API_PROVIDERS } from '../services/quotaAdapters';
import { formatShortDate } from '../services/quotaMath';
import { getSecureStorageBackendName } from '../services/secureStorage';
import { colors, radius } from '../theme/colors';
import { LiveApiProvider } from '../types';

export const ApiKeysScreen: React.FC = () => {
  const {
    apiStatuses,
    saveAndSyncApiKey,
    syncExistingApiKey,
    removeApiKey,
    lang,
    isRTL,
    t,
  } = useApp();

  const rowDir = isRTL ? 'row-reverse' : 'row';
  const alignText = isRTL ? 'right' : 'left';

  const [drafts, setDrafts] = useState<Partial<Record<LiveApiProvider, string>>>({});
  const [busyProvider, setBusyProvider] = useState<LiveApiProvider | null>(null);
  const [messages, setMessages] = useState<
    Partial<Record<LiveApiProvider, { ok: boolean; text: string }>>
  >({});

  const handleSaveAndSync = async (provider: LiveApiProvider) => {
    const raw = (drafts[provider] ?? '').trim();
    if (!raw) return;
    setBusyProvider(provider);
    try {
      const res = await saveAndSyncApiKey(provider, raw);
      setMessages((prev) => ({
        ...prev,
        [provider]: {
          ok: res.ok,
          text: lang === 'ar' ? res.messageAr : res.messageEn,
        },
      }));
      setDrafts((prev) => ({ ...prev, [provider]: '' }));
    } finally {
      setBusyProvider(null);
    }
  };

  const handleSync = async (provider: LiveApiProvider) => {
    setBusyProvider(provider);
    try {
      const res = await syncExistingApiKey(provider);
      setMessages((prev) => ({
        ...prev,
        [provider]: {
          ok: res.ok,
          text: lang === 'ar' ? res.messageAr : res.messageEn,
        },
      }));
    } finally {
      setBusyProvider(null);
    }
  };

  const handleRemove = async (provider: LiveApiProvider) => {
    await removeApiKey(provider);
    setMessages((prev) => {
      const copy = { ...prev };
      delete copy[provider];
      return copy;
    });
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.title, { textAlign: alignText }]}>{t.apiKeysTitle}</Text>
      <Text style={[styles.subtitle, { textAlign: alignText }]}>
        {t.apiKeysSubtitle}
      </Text>

      <View style={[styles.infoBanner, { flexDirection: rowDir }]}>
        <Ionicons name="lock-closed" size={16} color={colors.cyan} />
        <Text style={[styles.infoText, { textAlign: alignText }]}>
          {t.whyOptional}
          {'\n'}
          <Text style={styles.vaultHint}>{getSecureStorageBackendName()}</Text>
        </Text>
      </View>

      {API_PROVIDERS.map((meta) => {
        const status = apiStatuses[meta.provider];
        const msg = messages[meta.provider];
        const isBusy = busyProvider === meta.provider;

        return (
          <View key={meta.provider} style={styles.card}>
            <View style={[styles.cardHead, { flexDirection: rowDir }]}>
              <Text style={[styles.providerTitle, { textAlign: alignText }]}>
                {meta.label}
              </Text>
              <View
                style={[
                  styles.statusBadge,
                  status?.configured ? styles.badgeOk : styles.badgeIdle,
                ]}
              >
                <Text
                  style={[
                    styles.statusBadgeText,
                    {
                      color: status?.configured
                        ? colors.primary
                        : colors.textMuted,
                    },
                  ]}
                >
                  {status?.configured ? t.keyStoredSecurely : t.notConfigured}
                </Text>
              </View>
            </View>

            <Text style={[styles.hint, { textAlign: alignText }]}>
              {lang === 'ar' ? meta.keyHintAr : meta.keyHintEn}
            </Text>

            <Text style={styles.endpoint}>{meta.endpointSummary}</Text>

            {status?.configured && status.maskedKey && (
              <View style={[styles.savedRow, { flexDirection: rowDir }]}>
                <Text style={styles.maskedKey}>{status.maskedKey}</Text>
                {status.lastSyncAt && (
                  <Text style={styles.syncDate}>
                    {formatShortDate(status.lastSyncAt, lang)}
                  </Text>
                )}
              </View>
            )}

            <TextInput
              value={drafts[meta.provider] ?? ''}
              onChangeText={(txt) =>
                setDrafts((prev) => ({ ...prev, [meta.provider]: txt }))
              }
              placeholder={meta.placeholder}
              placeholderTextColor={colors.textMuted}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
            />

            <View style={[styles.actionsRow, { flexDirection: rowDir }]}>
              <Pressable
                onPress={() => handleSaveAndSync(meta.provider)}
                disabled={isBusy || !(drafts[meta.provider] ?? '').trim()}
                style={[
                  styles.primaryBtn,
                  !(drafts[meta.provider] ?? '').trim() && { opacity: 0.45 },
                ]}
              >
                {isBusy ? (
                  <ActivityIndicator size="small" color={colors.textInverse} />
                ) : (
                  <Text style={styles.primaryBtnText}>{t.saveAndSync}</Text>
                )}
              </Pressable>

              {status?.configured && (
                <>
                  <Pressable
                    onPress={() => handleSync(meta.provider)}
                    disabled={isBusy}
                    style={styles.secondaryBtn}
                  >
                    <Ionicons name="refresh" size={14} color={colors.cyan} />
                    <Text style={styles.secondaryBtnText}>{t.syncNow}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => handleRemove(meta.provider)}
                    disabled={isBusy}
                    style={styles.removeBtn}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={15}
                      color={colors.danger}
                    />
                  </Pressable>
                </>
              )}
            </View>

            {(msg || status?.lastMessage) && (
              <Text
                style={[
                  styles.resultText,
                  {
                    color: (msg ? msg.ok : status?.lastStatus === 'ok')
                      ? colors.primary
                      : colors.amber,
                    textAlign: alignText,
                  },
                ]}
              >
                {msg ? msg.text : status?.lastMessage}
              </Text>
            )}
          </View>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 30, gap: 14 },
  title: { fontSize: 22, fontWeight: '800', color: colors.textPrimary },
  subtitle: { fontSize: 13, color: colors.textSecondary, marginTop: -8 },
  infoBanner: {
    backgroundColor: colors.cyanSoft,
    borderColor: colors.cyanBorder,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: 12,
    gap: 10,
    alignItems: 'flex-start',
  },
  infoText: { flex: 1, fontSize: 12, color: colors.textPrimary, lineHeight: 18 },
  vaultHint: { color: colors.cyan, fontWeight: '700' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 9,
  },
  cardHead: { justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  providerTitle: { fontSize: 16, fontWeight: '800', color: colors.textPrimary },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  badgeOk: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryBorder,
  },
  badgeIdle: {
    backgroundColor: colors.bg,
    borderColor: colors.border,
  },
  statusBadgeText: { fontSize: 10, fontWeight: '700' },
  hint: { fontSize: 12, color: colors.textSecondary, lineHeight: 17 },
  endpoint: {
    fontSize: 10,
    color: colors.textMuted,
    fontFamily: 'monospace',
    backgroundColor: colors.bg,
    padding: 6,
    borderRadius: radius.sm,
  },
  savedRow: { justifyContent: 'space-between', alignItems: 'center' },
  maskedKey: { fontSize: 12, color: colors.primary, fontFamily: 'monospace' },
  syncDate: { fontSize: 11, color: colors.textMuted },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: colors.textPrimary,
    fontSize: 13,
  },
  actionsRow: { gap: 8, alignItems: 'center' },
  primaryBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontSize: 12, fontWeight: '800', color: colors.textInverse },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.cyanSoft,
    borderColor: colors.cyanBorder,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  secondaryBtnText: { fontSize: 12, fontWeight: '700', color: colors.cyan },
  removeBtn: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: 10,
  },
  resultText: { fontSize: 11, fontWeight: '600' },
});

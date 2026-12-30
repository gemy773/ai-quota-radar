import { Ionicons } from '@expo/vector-icons';
import * as AuthSession from 'expo-auth-session';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { getDemoRawEmails } from '../data/sampleData';
import { parseEmailToSignal } from '../services/emailParser';
import {
  buildRedirectUri,
  exchangeCodeForTokens,
  fetchGoogleProfile,
  getValidAccessToken,
  GMAIL_READONLY_SCOPES,
  GOOGLE_DISCOVERY,
} from '../services/gmailAuth';
import {
  buildNarrowGmailQuery,
  scanGmailForAISubscriptions,
  ScanProgress,
} from '../services/gmailScanner';
import { formatCurrency, formatShortDate } from '../services/quotaMath';
import { colors, radius } from '../theme/colors';
import { ParsedEmailSignal } from '../types';

export const ConnectGmailScreen: React.FC = () => {
  const {
    settings,
    updateSettings,
    gmailAccount,
    setGmailAccountInfo,
    disconnectGmail,
    importEmailSignals,
    lang,
    isRTL,
    t,
  } = useApp();

  const rowDir = isRTL ? 'row-reverse' : 'row';
  const alignText = isRTL ? 'right' : 'left';

  const [clientIdInput, setClientIdInput] = useState(settings.googleClientId);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<ScanProgress | null>(null);
  const [signals, setSignals] = useState<ParsedEmailSignal[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const redirectUri = useMemo(() => buildRedirectUri(), []);
  const queryPreview = useMemo(
    () => buildNarrowGmailQuery(settings.scanWindowDays),
    [settings.scanWindowDays]
  );

  // Real Google OAuth 2.0 + PKCE hook
  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: clientIdInput.trim() || 'MISSING_CLIENT_ID',
      scopes: GMAIL_READONLY_SCOPES,
      redirectUri,
      usePKCE: true,
      responseType: AuthSession.ResponseType.Code,
      extraParams: {
        access_type: 'offline',
        prompt: 'consent',
      },
    },
    GOOGLE_DISCOVERY
  );

  useEffect(() => {
    if (response?.type !== 'success' || !response.params?.code) return;
    (async () => {
      try {
        setBusy(true);
        setStatusMessage(null);
        const tokens = await exchangeCodeForTokens({
          code: response.params.code,
          clientId: clientIdInput.trim(),
          redirectUri,
          codeVerifier: request?.codeVerifier,
        });
        const profile = await fetchGoogleProfile(tokens.accessToken);
        await setGmailAccountInfo(profile);
        setStatusMessage(
          lang === 'ar'
            ? 'تم ربط Gmail بنجاح عبر OAuth 2.0 بدون أي باسورد!'
            : 'Gmail connected securely via OAuth 2.0 with zero password!'
        );
      } catch (err) {
        setStatusMessage(
          err instanceof Error
            ? err.message
            : lang === 'ar'
            ? 'تعذر إكمال الربط'
            : 'OAuth exchange failed'
        );
      } finally {
        setBusy(false);
      }
    })();
  }, [clientIdInput, lang, redirectUri, request?.codeVerifier, response, setGmailAccountInfo]);

  const handleSaveClientIdAndConnect = async () => {
    const trimmed = clientIdInput.trim();
    if (!trimmed) {
      Alert.alert(
        lang === 'ar' ? 'أدخل Google Client ID' : 'Google Client ID required',
        lang === 'ar'
          ? 'انسخ الـ Client ID من Google Cloud Console أو استخدم زر "تجربة المحلّل الذكي" لاختبار النظام الآن.'
          : 'Paste your Google Cloud OAuth Client ID, or tap "Run Demo Inbox Scan" to test the parser right now.'
      );
      return;
    }
    await updateSettings({ googleClientId: trimmed });
    await promptAsync();
  };

  const handleRealScan = async () => {
    try {
      setBusy(true);
      setStatusMessage(null);
      const token = await getValidAccessToken(settings.googleClientId || clientIdInput);
      if (!token) {
        setStatusMessage(
          lang === 'ar'
            ? 'انتهت الجلسة — أعد الربط عبر زر Google OAuth.'
            : 'Session expired — reconnect via Google OAuth.'
        );
        return;
      }
      const found = await scanGmailForAISubscriptions({
        accessToken: token,
        scanWindowDays: settings.scanWindowDays,
        onProgress: setProgress,
      });
      setSignals(found);
      if (found.length === 0) {
        setStatusMessage(t.noNewSignals);
      }
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Scan failed');
    } finally {
      setBusy(false);
    }
  };

  const handleDemoScan = async () => {
    setBusy(true);
    setStatusMessage(null);
    const sample = getDemoRawEmails();
    setProgress({
      phase: 'parsing',
      foundMessages: sample.length,
      processedMessages: sample.length,
      detectedSignals: 0,
    });

    const parsed: ParsedEmailSignal[] = [];
    for (const msg of sample) {
      const sig = parseEmailToSignal(msg);
      if (sig) parsed.push(sig);
    }
    setSignals(parsed);
    setProgress({
      phase: 'done',
      foundMessages: sample.length,
      processedMessages: sample.length,
      detectedSignals: parsed.length,
    });
    setStatusMessage(
      lang === 'ar'
        ? `تم تحليل ${sample.length} رسالة محليًا: اكتشفنا ${parsed.length} إشارات AI وتجاهلنا الرسائل الدعائية.`
        : `Parsed ${sample.length} messages locally: detected ${parsed.length} AI signals and ignored promo mail.`
    );
    setBusy(false);
  };

  const handleImport = async () => {
    if (signals.length === 0) return;
    await importEmailSignals(signals);
    setSignals([]);
    setStatusMessage(
      lang === 'ar'
        ? 'تمت إضافة وتحديث الاشتراكات في الرادار بنجاح!'
        : 'Subscriptions imported and updated in Radar!'
    );
  };

  const handleDisconnect = async () => {
    await disconnectGmail();
    setSignals([]);
    setProgress(null);
    setStatusMessage(
      lang === 'ar'
        ? 'تم إلغاء صلاحية التوكن وحذفه من الخزنة المشفرة.'
        : 'Token revoked at Google and wiped from secure storage.'
    );
  };

  const securityPoints = [t.secPoint1, t.secPoint2, t.secPoint3, t.secPoint4];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.title, { textAlign: alignText }]}>{t.gmailTitle}</Text>
      <Text style={[styles.subtitle, { textAlign: alignText }]}>
        {t.gmailSubtitle}
      </Text>

      {/* Zero-Password Trust Card */}
      <View style={styles.trustCard}>
        <View style={[styles.trustHeader, { flexDirection: rowDir }]}>
          <Ionicons name="shield-checkmark" size={19} color={colors.primary} />
          <Text style={[styles.trustTitle, { textAlign: alignText }]}>
            {t.zeroPasswordTitle}
          </Text>
        </View>
        {securityPoints.map((pt, idx) => (
          <View key={idx} style={[styles.pointRow, { flexDirection: rowDir }]}>
            <Ionicons name="checkmark-circle" size={15} color={colors.primary} />
            <Text style={[styles.pointText, { textAlign: alignText }]}>{pt}</Text>
          </View>
        ))}
      </View>

      {/* Connection State */}
      {gmailAccount ? (
        <View style={styles.connectedCard}>
          <View style={[styles.connectedHead, { flexDirection: rowDir }]}>
            <View style={styles.connectedBadge}>
              <Ionicons name="mail" size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.connectedLabel, { textAlign: alignText }]}>
                {t.connectedAs}
              </Text>
              <Text style={[styles.connectedEmail, { textAlign: alignText }]}>
                {gmailAccount.email}
              </Text>
              {gmailAccount.lastScanAt && (
                <Text style={[styles.lastScan, { textAlign: alignText }]}>
                  {t.lastScan}: {formatShortDate(gmailAccount.lastScanAt, lang)}
                </Text>
              )}
            </View>
          </View>

          <View style={styles.btnStack}>
            <Pressable
              onPress={handleRealScan}
              disabled={busy}
              style={styles.primaryBtn}
            >
              <Ionicons name="scan-outline" size={16} color={colors.textInverse} />
              <Text style={styles.primaryBtnText}>{t.scanNowBtn}</Text>
            </Pressable>
            <Pressable
              onPress={handleDisconnect}
              disabled={busy}
              style={styles.dangerBtn}
            >
              <Ionicons name="unlink-outline" size={16} color={colors.danger} />
              <Text style={styles.dangerBtnText}>{t.disconnectBtn}</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.setupCard}>
          <Text style={[styles.label, { textAlign: alignText }]}>
            {t.clientIdLabel}
          </Text>
          <TextInput
            value={clientIdInput}
            onChangeText={setClientIdInput}
            placeholder={t.clientIdPlaceholder}
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />
          <Text style={[styles.helper, { textAlign: alignText }]}>
            {t.clientIdHelp}
          </Text>
          <View style={styles.codeBox}>
            <Text selectable style={styles.codeText}>
              {redirectUri}
            </Text>
          </View>

          <Pressable
            onPress={handleSaveClientIdAndConnect}
            disabled={busy || !request}
            style={({ pressed }) => [
              styles.primaryBtn,
              pressed && { opacity: 0.85 },
            ]}
          >
            <Ionicons name="logo-google" size={16} color={colors.textInverse} />
            <Text style={styles.primaryBtnText}>{t.connectGmailBtn}</Text>
          </Pressable>

          <Pressable
            onPress={handleDemoScan}
            disabled={busy}
            style={({ pressed }) => [
              styles.demoScanBtn,
              pressed && { opacity: 0.85 },
            ]}
          >
            <Ionicons name="flask-outline" size={16} color={colors.violet} />
            <Text style={styles.demoScanText}>{t.runDemoScanBtn}</Text>
          </Pressable>
        </View>
      )}

      {/* Live Progress / Status */}
      {busy && (
        <View style={[styles.statusBox, { flexDirection: rowDir }]}>
          <ActivityIndicator size="small" color={colors.cyan} />
          <Text style={styles.statusText}>
            {progress
              ? `${t.scanning} (${progress.processedMessages}/${progress.foundMessages})`
              : t.scanning}
          </Text>
        </View>
      )}
      {statusMessage && !busy && (
        <View style={styles.statusBox}>
          <Text style={[styles.statusText, { textAlign: alignText }]}>
            {statusMessage}
          </Text>
        </View>
      )}

      {/* Review Detected Signals before import */}
      {signals.length > 0 && (
        <View style={styles.signalsCard}>
          <Text style={[styles.sectionTitle, { textAlign: alignText }]}>
            {t.detectedSignalsTitle} ({signals.length})
          </Text>
          {signals.map((sig) => (
            <View
              key={sig.messageId}
              style={[styles.signalRow, { flexDirection: rowDir }]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.signalTool, { textAlign: alignText }]}>
                  {sig.toolName}{' '}
                  {sig.planName ? `• ${sig.planName}` : ''}
                </Text>
                <Text
                  style={[styles.signalSub, { textAlign: alignText }]}
                  numberOfLines={1}
                >
                  {sig.subject}
                </Text>
                <Text style={[styles.signalMeta, { textAlign: alignText }]}>
                  {sig.signalType} • {t.confidence}:{' '}
                  {Math.round(sig.confidence * 100)}%
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 2 }}>
                {sig.price !== undefined && sig.currency && (
                  <Text style={styles.signalPrice}>
                    {formatCurrency(sig.price, sig.currency)}
                  </Text>
                )}
                {sig.quotaAlertPct !== undefined && (
                  <Text style={styles.signalAlertPct}>{sig.quotaAlertPct}%</Text>
                )}
              </View>
            </View>
          ))}
          <Pressable onPress={handleImport} style={styles.primaryBtn}>
            <Ionicons
              name="download-outline"
              size={16}
              color={colors.textInverse}
            />
            <Text style={styles.primaryBtnText}>{t.importSelectedBtn}</Text>
          </Pressable>
        </View>
      )}

      {/* Transparent Query Preview */}
      <View style={styles.queryCard}>
        <Text style={[styles.queryTitle, { textAlign: alignText }]}>
          {t.queryPreviewTitle}
        </Text>
        <Text selectable style={styles.queryCode}>
          {queryPreview}
        </Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 30, gap: 14 },
  title: { fontSize: 22, fontWeight: '800', color: colors.textPrimary },
  subtitle: { fontSize: 13, color: colors.textSecondary, marginTop: -8 },
  trustCard: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryBorder,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: 14,
    gap: 8,
  },
  trustHeader: { alignItems: 'center', gap: 8, marginBottom: 2 },
  trustTitle: { fontSize: 14, fontWeight: '800', color: colors.primary, flex: 1 },
  pointRow: { alignItems: 'flex-start', gap: 8 },
  pointText: { flex: 1, fontSize: 12, color: colors.textPrimary, lineHeight: 18 },
  setupCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 15,
    gap: 10,
  },
  connectedCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    padding: 15,
    gap: 12,
  },
  connectedHead: { alignItems: 'center', gap: 12 },
  connectedBadge: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  connectedLabel: { fontSize: 11, color: colors.textSecondary },
  connectedEmail: { fontSize: 15, fontWeight: '700', color: colors.textPrimary },
  lastScan: { fontSize: 11, color: colors.textMuted },
  btnStack: { gap: 8 },
  label: { fontSize: 12, fontWeight: '700', color: colors.textPrimary },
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
  helper: { fontSize: 11, color: colors.textSecondary, lineHeight: 16 },
  codeBox: {
    backgroundColor: colors.bg,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 9,
  },
  codeText: { fontSize: 11, color: colors.cyan, fontFamily: 'monospace' },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 12,
  },
  primaryBtnText: { fontSize: 13, fontWeight: '800', color: colors.textInverse },
  demoScanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.violetSoft,
    borderColor: colors.violetBorder,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: 11,
  },
  demoScanText: { fontSize: 13, fontWeight: '700', color: colors.violet },
  dangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: 11,
  },
  dangerBtnText: { fontSize: 13, fontWeight: '700', color: colors.danger },
  statusBox: {
    backgroundColor: colors.cyanSoft,
    borderColor: colors.cyanBorder,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: 12,
    alignItems: 'center',
    gap: 8,
  },
  statusText: { fontSize: 12, color: colors.cyan, fontWeight: '600', flex: 1 },
  signalsCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    padding: 14,
    gap: 10,
  },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: colors.textPrimary },
  signalRow: {
    backgroundColor: colors.surfaceSoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
    alignItems: 'center',
    gap: 8,
  },
  signalTool: { fontSize: 13, fontWeight: '700', color: colors.textPrimary },
  signalSub: { fontSize: 11, color: colors.textSecondary },
  signalMeta: { fontSize: 10, color: colors.primary },
  signalPrice: { fontSize: 13, fontWeight: '800', color: colors.textPrimary },
  signalAlertPct: { fontSize: 12, fontWeight: '800', color: colors.amber },
  queryCard: {
    backgroundColor: colors.surfaceSoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 6,
  },
  queryTitle: { fontSize: 11, fontWeight: '700', color: colors.textSecondary },
  queryCode: { fontSize: 10, color: colors.textMuted, lineHeight: 15, fontFamily: 'monospace' },
});

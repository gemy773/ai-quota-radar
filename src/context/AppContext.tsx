import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { createDemoSubscriptions } from '../data/sampleData';
import { strings } from '../i18n/translations';
import { mergeSignalsIntoSubscriptions } from '../services/emailParser';
import { revokeAndDisconnectGmail } from '../services/gmailAuth';
import {
  DEFAULT_SETTINGS,
  loadApiStatuses,
  loadGmailAccount,
  loadSettings,
  loadSubscriptions,
  saveApiStatuses,
  saveGmailAccount,
  saveSettings,
  saveSubscriptions,
  wipeAllLocalData,
} from '../services/localDatabase';
import { rescheduleRenewalNotifications } from '../services/notifications';
import { syncLiveQuota } from '../services/quotaAdapters';
import { computeNextResetIso } from '../services/quotaMath';
import {
  deleteProviderApiKey,
  loadProviderApiKey,
  maskSecret,
  saveProviderApiKey,
  wipeAllSecrets,
} from '../services/secureStorage';
import {
  AISubscription,
  ApiKeyStatus,
  AppSettings,
  GmailAccountInfo,
  Language,
  LiveApiProvider,
  LiveQuotaSyncResult,
  ParsedEmailSignal,
} from '../types';

interface AppContextValue {
  ready: boolean;
  subscriptions: AISubscription[];
  settings: AppSettings;
  gmailAccount: GmailAccountInfo | null;
  apiStatuses: Partial<Record<LiveApiProvider, ApiKeyStatus>>;
  lang: Language;
  isRTL: boolean;
  t: (typeof strings)['ar'] | (typeof strings)['en'];
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  toggleLanguage: () => Promise<void>;
  addOrUpdateSubscription: (sub: AISubscription) => Promise<void>;
  deleteSubscription: (id: string) => Promise<void>;
  adjustQuotaUsage: (subId: string, windowId: string, delta: number) => Promise<void>;
  setQuotaUsage: (subId: string, windowId: string, used: number) => Promise<void>;
  resetQuotaWindow: (subId: string, windowId: string) => Promise<void>;
  importEmailSignals: (signals: ParsedEmailSignal[]) => Promise<void>;
  setGmailAccountInfo: (info: GmailAccountInfo | null) => Promise<void>;
  disconnectGmail: () => Promise<void>;
  saveAndSyncApiKey: (
    provider: LiveApiProvider,
    rawKey: string
  ) => Promise<LiveQuotaSyncResult>;
  syncExistingApiKey: (provider: LiveApiProvider) => Promise<LiveQuotaSyncResult>;
  removeApiKey: (provider: LiveApiProvider) => Promise<void>;
  toggleDemoMode: (enable: boolean) => Promise<void>;
  wipeEverything: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [ready, setReady] = useState(false);
  const [subscriptions, setSubscriptions] = useState<AISubscription[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [gmailAccount, setGmailAccount] = useState<GmailAccountInfo | null>(null);
  const [apiStatuses, setApiStatuses] = useState<
    Partial<Record<LiveApiProvider, ApiKeyStatus>>
  >({});

  useEffect(() => {
    (async () => {
      try {
        const [loadedSettings, loadedSubs, loadedAccount, loadedStatuses] =
          await Promise.all([
            loadSettings(),
            loadSubscriptions(),
            loadGmailAccount(),
            loadApiStatuses(),
          ]);

        setSettings(loadedSettings);
        setGmailAccount(loadedAccount);
        setApiStatuses(loadedStatuses);

        if (loadedSubs !== null) {
          setSubscriptions(loadedSubs);
        } else if (loadedSettings.demoMode) {
          const demo = createDemoSubscriptions();
          setSubscriptions(demo);
          await saveSubscriptions(demo);
        } else {
          setSubscriptions([]);
        }
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const persistSubscriptions = useCallback(
    async (next: AISubscription[], currentSettings: AppSettings) => {
      setSubscriptions(next);
      await saveSubscriptions(next);
      rescheduleRenewalNotifications(
        next,
        currentSettings.reminderLeadDays,
        currentSettings.notificationsEnabled,
        currentSettings.language
      ).catch(() => undefined);
    },
    []
  );

  const updateSettings = useCallback(
    async (patch: Partial<AppSettings>) => {
      const next = { ...settings, ...patch };
      setSettings(next);
      await saveSettings(next);
      if (
        patch.notificationsEnabled !== undefined ||
        patch.reminderLeadDays !== undefined ||
        patch.language !== undefined
      ) {
        rescheduleRenewalNotifications(
          subscriptions,
          next.reminderLeadDays,
          next.notificationsEnabled,
          next.language
        ).catch(() => undefined);
      }
    },
    [settings, subscriptions]
  );

  const toggleLanguage = useCallback(async () => {
    const nextLang: Language = settings.language === 'ar' ? 'en' : 'ar';
    await updateSettings({ language: nextLang });
  }, [settings.language, updateSettings]);

  const addOrUpdateSubscription = useCallback(
    async (sub: AISubscription) => {
      const exists = subscriptions.some((item) => item.id === sub.id);
      const updated = exists
        ? subscriptions.map((item) => (item.id === sub.id ? sub : item))
        : [sub, ...subscriptions];
      await persistSubscriptions(updated, settings);
    },
    [persistSubscriptions, settings, subscriptions]
  );

  const deleteSubscription = useCallback(
    async (id: string) => {
      const next = subscriptions.filter((s) => s.id !== id);
      await persistSubscriptions(next, settings);
    },
    [persistSubscriptions, settings, subscriptions]
  );

  const adjustQuotaUsage = useCallback(
    async (subId: string, windowId: string, delta: number) => {
      const next = subscriptions.map((s) => {
        if (s.id !== subId) return s;
        return {
          ...s,
          updatedAt: new Date().toISOString(),
          quotaWindows: s.quotaWindows.map((q) => {
            if (q.id !== windowId) return q;
            const raw = Math.max(0, q.used + delta);
            const clamped = q.limit !== null ? Math.min(q.limit, raw) : raw;
            return { ...q, used: Number(clamped.toFixed(2)) };
          }),
        };
      });
      await persistSubscriptions(next, settings);
    },
    [persistSubscriptions, settings, subscriptions]
  );

  const setQuotaUsage = useCallback(
    async (subId: string, windowId: string, used: number) => {
      const next = subscriptions.map((s) => {
        if (s.id !== subId) return s;
        return {
          ...s,
          updatedAt: new Date().toISOString(),
          quotaWindows: s.quotaWindows.map((q) => {
            if (q.id !== windowId) return q;
            const clean = Math.max(0, used);
            return { ...q, used: Number(clean.toFixed(2)) };
          }),
        };
      });
      await persistSubscriptions(next, settings);
    },
    [persistSubscriptions, settings, subscriptions]
  );

  const resetQuotaWindow = useCallback(
    async (subId: string, windowId: string) => {
      const next = subscriptions.map((s) => {
        if (s.id !== subId) return s;
        return {
          ...s,
          updatedAt: new Date().toISOString(),
          quotaWindows: s.quotaWindows.map((q) =>
            q.id === windowId
              ? {
                  ...q,
                  used: 0,
                  nextResetAt: computeNextResetIso(q.resetCycle, s.nextRenewalAt),
                }
              : q
          ),
        };
      });
      await persistSubscriptions(next, settings);
    },
    [persistSubscriptions, settings, subscriptions]
  );

  const importEmailSignals = useCallback(
    async (signals: ParsedEmailSignal[]) => {
      const merged = mergeSignalsIntoSubscriptions(subscriptions, signals);
      await persistSubscriptions(merged, settings);
      if (gmailAccount) {
        const updatedInfo = {
          ...gmailAccount,
          lastScanAt: new Date().toISOString(),
        };
        setGmailAccount(updatedInfo);
        await saveGmailAccount(updatedInfo);
      }
    },
    [gmailAccount, persistSubscriptions, settings, subscriptions]
  );

  const setGmailAccountInfo = useCallback(
    async (info: GmailAccountInfo | null) => {
      setGmailAccount(info);
      await saveGmailAccount(info);
    },
    []
  );

  const disconnectGmail = useCallback(async () => {
    await revokeAndDisconnectGmail();
    setGmailAccount(null);
    await saveGmailAccount(null);
  }, []);

  const applyLiveSyncResult = useCallback(
    async (provider: LiveApiProvider, result: LiveQuotaSyncResult) => {
      if (!result.ok) return;
      const nowIso = new Date().toISOString();
      const next = subscriptions.map((s) => {
        if (s.liveApiProvider !== provider) return s;
        const sources = s.sources.includes('live_api')
          ? s.sources
          : [...s.sources, 'live_api' as const];
        return {
          ...s,
          sources,
          planName: result.planName ?? s.planName,
          nextRenewalAt: result.nextResetAt ?? s.nextRenewalAt,
          updatedAt: nowIso,
          quotaWindows: s.quotaWindows.map((q, idx) => {
            if (idx !== 0) return q;
            return {
              ...q,
              used: result.used ?? q.used,
              limit: result.limit !== undefined ? result.limit : q.limit,
              unit: result.unit ?? q.unit,
              nextResetAt: result.nextResetAt ?? q.nextResetAt,
              isLiveSynced: true,
              lastSyncedAt: nowIso,
            };
          }),
        };
      });
      await persistSubscriptions(next, settings);
    },
    [persistSubscriptions, settings, subscriptions]
  );

  const saveAndSyncApiKey = useCallback(
    async (
      provider: LiveApiProvider,
      rawKey: string
    ): Promise<LiveQuotaSyncResult> => {
      await saveProviderApiKey(provider, rawKey);
      const result = await syncLiveQuota(provider, rawKey);
      const nextStatuses: Partial<Record<LiveApiProvider, ApiKeyStatus>> = {
        ...apiStatuses,
        [provider]: {
          provider,
          configured: true,
          maskedKey: maskSecret(rawKey),
          lastSyncAt: new Date().toISOString(),
          lastStatus: result.ok ? 'ok' : 'error',
          lastMessage:
            settings.language === 'ar' ? result.messageAr : result.messageEn,
        },
      };
      setApiStatuses(nextStatuses);
      await saveApiStatuses(nextStatuses);
      await applyLiveSyncResult(provider, result);
      return result;
    },
    [apiStatuses, applyLiveSyncResult, settings.language]
  );

  const syncExistingApiKey = useCallback(
    async (provider: LiveApiProvider): Promise<LiveQuotaSyncResult> => {
      const key = await loadProviderApiKey(provider);
      if (!key) {
        return {
          provider,
          ok: false,
          messageAr: 'لا يوجد مفتاح محفوظ لهذا المزود',
          messageEn: 'No saved API key for this provider',
        };
      }
      const result = await syncLiveQuota(provider, key);
      const nextStatuses: Partial<Record<LiveApiProvider, ApiKeyStatus>> = {
        ...apiStatuses,
        [provider]: {
          provider,
          configured: true,
          maskedKey: maskSecret(key),
          lastSyncAt: new Date().toISOString(),
          lastStatus: result.ok ? 'ok' : 'error',
          lastMessage:
            settings.language === 'ar' ? result.messageAr : result.messageEn,
        },
      };
      setApiStatuses(nextStatuses);
      await saveApiStatuses(nextStatuses);
      await applyLiveSyncResult(provider, result);
      return result;
    },
    [apiStatuses, applyLiveSyncResult, settings.language]
  );

  const removeApiKey = useCallback(
    async (provider: LiveApiProvider) => {
      await deleteProviderApiKey(provider);
      const next = { ...apiStatuses };
      delete next[provider];
      setApiStatuses(next);
      await saveApiStatuses(next);
    },
    [apiStatuses]
  );

  const toggleDemoMode = useCallback(
    async (enable: boolean) => {
      const nextSettings = { ...settings, demoMode: enable };
      setSettings(nextSettings);
      await saveSettings(nextSettings);
      if (enable) {
        const hasNonDemo = subscriptions.filter((s) => !s.sources.includes('demo'));
        const demo = createDemoSubscriptions();
        await persistSubscriptions([...hasNonDemo, ...demo], nextSettings);
      } else {
        const cleaned = subscriptions.filter((s) => !s.sources.includes('demo'));
        await persistSubscriptions(cleaned, nextSettings);
      }
    },
    [persistSubscriptions, settings, subscriptions]
  );

  const wipeEverything = useCallback(async () => {
    await revokeAndDisconnectGmail();
    await wipeAllSecrets();
    await wipeAllLocalData();
    setSubscriptions([]);
    setGmailAccount(null);
    setApiStatuses({});
    setSettings({ ...DEFAULT_SETTINGS, demoMode: false, language: settings.language });
    await saveSettings({
      ...DEFAULT_SETTINGS,
      demoMode: false,
      language: settings.language,
    });
  }, [settings.language]);

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      subscriptions,
      settings,
      gmailAccount,
      apiStatuses,
      lang: settings.language,
      isRTL: settings.language === 'ar',
      t: strings[settings.language],
      updateSettings,
      toggleLanguage,
      addOrUpdateSubscription,
      deleteSubscription,
      adjustQuotaUsage,
      setQuotaUsage,
      resetQuotaWindow,
      importEmailSignals,
      setGmailAccountInfo,
      disconnectGmail,
      saveAndSyncApiKey,
      syncExistingApiKey,
      removeApiKey,
      toggleDemoMode,
      wipeEverything,
    }),
    [
      ready,
      subscriptions,
      settings,
      gmailAccount,
      apiStatuses,
      updateSettings,
      toggleLanguage,
      addOrUpdateSubscription,
      deleteSubscription,
      adjustQuotaUsage,
      setQuotaUsage,
      resetQuotaWindow,
      importEmailSignals,
      setGmailAccountInfo,
      disconnectGmail,
      saveAndSyncApiKey,
      syncExistingApiKey,
      removeApiKey,
      toggleDemoMode,
      wipeEverything,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

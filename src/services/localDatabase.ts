import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AISubscription,
  ApiKeyStatus,
  AppSettings,
  GmailAccountInfo,
  LiveApiProvider,
} from '../types';

const STORAGE_KEYS = {
  SUBSCRIPTIONS: 'aqr_subscriptions_v1',
  SETTINGS: 'aqr_settings_v1',
  GMAIL_ACCOUNT: 'aqr_gmail_account_v1',
  API_STATUSES: 'aqr_api_statuses_v1',
  LAST_SIGNALS_COUNT: 'aqr_last_signals_count_v1',
} as const;

export const DEFAULT_SETTINGS: AppSettings = {
  language: 'ar',
  defaultCurrency: 'USD',
  reminderLeadDays: [3, 1],
  notificationsEnabled: true,
  demoMode: true,
  googleClientId: '',
  scanWindowDays: 180,
};

export async function loadSubscriptions(): Promise<AISubscription[] | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEYS.SUBSCRIPTIONS);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AISubscription[];
  } catch {
    return null;
  }
}

export async function saveSubscriptions(subs: AISubscription[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.SUBSCRIPTIONS, JSON.stringify(subs));
}

export async function loadSettings(): Promise<AppSettings> {
  const raw = await AsyncStorage.getItem(STORAGE_KEYS.SETTINGS);
  if (!raw) return DEFAULT_SETTINGS;
  try {
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
}

export async function loadGmailAccount(): Promise<GmailAccountInfo | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEYS.GMAIL_ACCOUNT);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as GmailAccountInfo;
  } catch {
    return null;
  }
}

export async function saveGmailAccount(
  info: GmailAccountInfo | null
): Promise<void> {
  if (!info) {
    await AsyncStorage.removeItem(STORAGE_KEYS.GMAIL_ACCOUNT);
    return;
  }
  await AsyncStorage.setItem(STORAGE_KEYS.GMAIL_ACCOUNT, JSON.stringify(info));
}

export async function loadApiStatuses(): Promise<
  Partial<Record<LiveApiProvider, ApiKeyStatus>>
> {
  const raw = await AsyncStorage.getItem(STORAGE_KEYS.API_STATUSES);
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Partial<Record<LiveApiProvider, ApiKeyStatus>>;
  } catch {
    return {};
  }
}

export async function saveApiStatuses(
  statuses: Partial<Record<LiveApiProvider, ApiKeyStatus>>
): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.API_STATUSES, JSON.stringify(statuses));
}

export async function wipeAllLocalData(): Promise<void> {
  await AsyncStorage.multiRemove(Object.values(STORAGE_KEYS));
}

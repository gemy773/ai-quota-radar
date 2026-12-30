import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { LiveApiProvider, OAuthTokens } from '../types';

const KEYS = {
  GMAIL_TOKENS: 'aqr_gmail_oauth_tokens_v1',
  API_KEY_PREFIX: 'aqr_api_key_v1_',
} as const;

// In-memory fallback only for web preview (never persists secrets to localStorage)
const memoryFallback = new Map<string, string>();

async function secureSet(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    memoryFallback.set(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

async function secureGet(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return memoryFallback.get(key) ?? null;
  }
  return SecureStore.getItemAsync(key);
}

async function secureDelete(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    memoryFallback.delete(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export async function saveGmailTokens(tokens: OAuthTokens): Promise<void> {
  await secureSet(KEYS.GMAIL_TOKENS, JSON.stringify(tokens));
}

export async function loadGmailTokens(): Promise<OAuthTokens | null> {
  const raw = await secureGet(KEYS.GMAIL_TOKENS);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as OAuthTokens;
  } catch {
    return null;
  }
}

export async function deleteGmailTokens(): Promise<void> {
  await secureDelete(KEYS.GMAIL_TOKENS);
}

export async function saveProviderApiKey(
  provider: LiveApiProvider,
  apiKey: string
): Promise<void> {
  await secureSet(`${KEYS.API_KEY_PREFIX}${provider}`, apiKey.trim());
}

export async function loadProviderApiKey(
  provider: LiveApiProvider
): Promise<string | null> {
  return secureGet(`${KEYS.API_KEY_PREFIX}${provider}`);
}

export async function deleteProviderApiKey(
  provider: LiveApiProvider
): Promise<void> {
  await secureDelete(`${KEYS.API_KEY_PREFIX}${provider}`);
}

export function maskSecret(secret: string): string {
  const trimmed = secret.trim();
  if (trimmed.length <= 8) return '••••••••';
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

export async function wipeAllSecrets(): Promise<void> {
  await deleteGmailTokens();
  const providers: LiveApiProvider[] = [
    'openrouter',
    'elevenlabs',
    'openai_admin',
    'anthropic_admin',
  ];
  await Promise.all(providers.map((p) => deleteProviderApiKey(p)));
}

export function getSecureStorageBackendName(): string {
  if (Platform.OS === 'ios') return 'iOS Keychain (This Device Only)';
  if (Platform.OS === 'android') return 'Android Keystore (Encrypted)';
  return 'In-Memory Session Vault (Web Preview)';
}

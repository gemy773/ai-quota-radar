import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { GmailAccountInfo, OAuthTokens } from '../types';
import {
  deleteGmailTokens,
  loadGmailTokens,
  saveGmailTokens,
} from './secureStorage';

WebBrowser.maybeCompleteAuthSession();

export const GMAIL_READONLY_SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
];

export const GOOGLE_DISCOVERY: AuthSession.DiscoveryDocument = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
  revocationEndpoint: 'https://oauth2.googleapis.com/revoke',
};

export function buildRedirectUri(): string {
  return AuthSession.makeRedirectUri({
    scheme: 'aiquotaradar',
    path: 'oauth2redirect',
  });
}

export async function exchangeCodeForTokens(params: {
  code: string;
  clientId: string;
  redirectUri: string;
  codeVerifier?: string;
}): Promise<OAuthTokens> {
  const result = await AuthSession.exchangeCodeAsync(
    {
      clientId: params.clientId.trim(),
      code: params.code,
      redirectUri: params.redirectUri,
      extraParams: params.codeVerifier
        ? { code_verifier: params.codeVerifier }
        : undefined,
    },
    GOOGLE_DISCOVERY
  );

  const tokens: OAuthTokens = {
    accessToken: result.accessToken,
    refreshToken: result.refreshToken ?? undefined,
    expiresAt: Date.now() + (result.expiresIn ?? 3600) * 1000,
    scope: result.scope,
    tokenType: result.tokenType,
  };
  await saveGmailTokens(tokens);
  return tokens;
}

export async function getValidAccessToken(
  clientId: string
): Promise<string | null> {
  const tokens = await loadGmailTokens();
  if (!tokens) return null;

  // Still valid with 60s safety buffer
  if (tokens.expiresAt > Date.now() + 60_000) {
    return tokens.accessToken;
  }

  if (!tokens.refreshToken || !clientId.trim()) {
    return null;
  }

  const refreshed = await AuthSession.refreshAsync(
    {
      clientId: clientId.trim(),
      refreshToken: tokens.refreshToken,
    },
    GOOGLE_DISCOVERY
  );

  const nextTokens: OAuthTokens = {
    accessToken: refreshed.accessToken,
    refreshToken: refreshed.refreshToken ?? tokens.refreshToken,
    expiresAt: Date.now() + (refreshed.expiresIn ?? 3600) * 1000,
    scope: refreshed.scope ?? tokens.scope,
    tokenType: refreshed.tokenType ?? tokens.tokenType,
  };
  await saveGmailTokens(nextTokens);
  return nextTokens.accessToken;
}

export async function fetchGoogleProfile(
  accessToken: string
): Promise<GmailAccountInfo> {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error(`Google profile request failed (${res.status})`);
  }
  const data = (await res.json()) as { email: string; name?: string };
  return {
    email: data.email,
    name: data.name,
    connectedAt: new Date().toISOString(),
    scopes: GMAIL_READONLY_SCOPES,
    isDemo: false,
  };
}

/**
 * Permanently revokes the OAuth token directly at Google and wipes it from Keystore/Keychain.
 */
export async function revokeAndDisconnectGmail(): Promise<void> {
  const tokens = await loadGmailTokens();
  if (tokens?.accessToken) {
    try {
      await fetch(
        `${GOOGLE_DISCOVERY.revocationEndpoint}?token=${encodeURIComponent(
          tokens.refreshToken ?? tokens.accessToken
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        }
      );
    } catch {
      // Proceed to delete local token even if offline
    }
  }
  await deleteGmailTokens();
}

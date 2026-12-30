export type Language = 'ar' | 'en';

export type CurrencyCode = 'USD' | 'EGP' | 'EUR' | 'SAR';

export type BillingCycle =
  | 'weekly'
  | 'monthly'
  | 'annual'
  | 'payg'
  | 'free';

export type QuotaResetCycle =
  | 'rolling_3h'
  | 'rolling_5h'
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'billing_cycle'
  | 'credits_never_expire';

export type DataSource = 'gmail_oauth' | 'live_api' | 'manual' | 'demo';

export type ToolCategory =
  | 'llm'
  | 'coding'
  | 'image'
  | 'audio'
  | 'video'
  | 'search'
  | 'api_router';

export type LiveApiProvider =
  | 'openrouter'
  | 'elevenlabs'
  | 'openai_admin'
  | 'anthropic_admin';

export interface QuotaWindow {
  id: string;
  labelAr: string;
  labelEn: string;
  unit: string;
  used: number;
  limit: number | null; // null means unlimited / dynamic
  resetCycle: QuotaResetCycle;
  nextResetAt: string; // ISO date string
  notesAr?: string;
  notesEn?: string;
  isLiveSynced?: boolean;
  lastSyncedAt?: string;
}

export interface EmailEvidence {
  messageId: string;
  sender: string;
  subject: string;
  receivedAt: string; // ISO date string
  signalType: 'receipt' | 'renewal_reminder' | 'welcome' | 'quota_alert' | 'cancellation';
  confidence: number; // 0..1
}

export interface AISubscription {
  id: string;
  catalogId: string | null; // matches aiCatalog.id or null for custom
  name: string;
  vendor: string;
  category: ToolCategory;
  accentColor: string;
  badgeText: string; // 2-3 char monogram
  planName: string;
  status: 'active' | 'trial' | 'canceling' | 'expired';
  price: number;
  currency: CurrencyCode;
  billingCycle: BillingCycle;
  lastBilledAt?: string; // ISO
  nextRenewalAt: string; // ISO
  autoRenew: boolean;
  sources: DataSource[];
  liveApiProvider?: LiveApiProvider;
  quotaWindows: QuotaWindow[];
  emailEvidence?: EmailEvidence[];
  alertsEnabled: boolean;
  notes?: string;
  updatedAt: string;
}

export interface CatalogTool {
  id: string;
  name: string;
  vendor: string;
  category: ToolCategory;
  accentColor: string;
  badgeText: string;
  senderDomains: string[];
  subjectKeywords: string[];
  defaultPlans: {
    name: string;
    price: number;
    currency: CurrencyCode;
    billingCycle: BillingCycle;
    quotas: Omit<QuotaWindow, 'nextResetAt'>[];
  }[];
  liveApiProvider?: LiveApiProvider;
  manageUrl: string;
  quotaHintAr: string;
  quotaHintEn: string;
}

export interface ParsedEmailSignal {
  messageId: string;
  catalogId: string;
  toolName: string;
  vendor: string;
  sender: string;
  subject: string;
  receivedAt: string;
  signalType: EmailEvidence['signalType'];
  planName?: string;
  price?: number;
  currency?: CurrencyCode;
  billingCycle?: BillingCycle;
  nextRenewalAt?: string;
  quotaAlertPct?: number; // e.g., 80, 90, 100
  confidence: number;
}

export interface GmailAccountInfo {
  email: string;
  name?: string;
  connectedAt: string;
  lastScanAt?: string;
  scopes: string[];
  isDemo?: boolean;
}

export interface OAuthTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number; // unix ms
  scope?: string;
  tokenType?: string;
}

export interface ApiKeyStatus {
  provider: LiveApiProvider;
  configured: boolean;
  lastSyncAt?: string;
  lastStatus?: 'ok' | 'error';
  lastMessage?: string;
  maskedKey?: string;
}

export interface LiveQuotaSyncResult {
  provider: LiveApiProvider;
  ok: boolean;
  used?: number;
  limit?: number | null;
  unit?: string;
  planName?: string;
  nextResetAt?: string;
  currency?: CurrencyCode;
  remainingCredits?: number;
  messageAr: string;
  messageEn: string;
}

export interface AppSettings {
  language: Language;
  defaultCurrency: CurrencyCode;
  reminderLeadDays: number[]; // e.g. [3, 1]
  notificationsEnabled: boolean;
  demoMode: boolean;
  googleClientId: string;
  scanWindowDays: number; // e.g. 180
}

export type ScreenName =
  | 'dashboard'
  | 'renewals'
  | 'gmail'
  | 'apikeys'
  | 'settings';

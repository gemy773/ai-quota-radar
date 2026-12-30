import {
  AISubscription,
  BillingCycle,
  CurrencyCode,
  Language,
  QuotaResetCycle,
  QuotaWindow,
} from '../types';

// Approximate display conversion rates for unified monthly spend overview
const USD_RATES: Record<CurrencyCode, number> = {
  USD: 1,
  EUR: 0.92,
  SAR: 3.75,
  EGP: 49.5,
};

export function convertCurrency(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode
): number {
  if (from === to) return amount;
  const inUsd = amount / USD_RATES[from];
  return inUsd * USD_RATES[to];
}

export function normalizeMonthlyPrice(
  price: number,
  cycle: BillingCycle
): number {
  switch (cycle) {
    case 'weekly':
      return price * 4.333;
    case 'monthly':
      return price;
    case 'annual':
      return price / 12;
    case 'payg':
    case 'free':
    default:
      return 0;
  }
}

export function computeTotalMonthlySpend(
  subs: AISubscription[],
  targetCurrency: CurrencyCode
): number {
  return subs
    .filter((s) => s.status === 'active' || s.status === 'trial')
    .reduce((sum, s) => {
      const monthly = normalizeMonthlyPrice(s.price, s.billingCycle);
      return sum + convertCurrency(monthly, s.currency, targetCurrency);
    }, 0);
}

export function daysUntil(isoDate: string, now: Date = new Date()): number {
  const target = new Date(isoDate).getTime();
  if (Number.isNaN(target)) return 999;
  const diffMs = target - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function computeNextResetIso(
  cycle: QuotaResetCycle,
  renewalIso?: string,
  from: Date = new Date()
): string {
  const d = new Date(from.getTime());
  switch (cycle) {
    case 'rolling_3h':
      d.setHours(d.getHours() + 3);
      return d.toISOString();
    case 'rolling_5h':
      d.setHours(d.getHours() + 5);
      return d.toISOString();
    case 'daily':
      d.setDate(d.getDate() + 1);
      d.setHours(0, 0, 0, 0);
      return d.toISOString();
    case 'weekly':
      d.setDate(d.getDate() + 7);
      return d.toISOString();
    case 'monthly':
      d.setMonth(d.getMonth() + 1);
      d.setDate(1);
      d.setHours(0, 0, 0, 0);
      return d.toISOString();
    case 'billing_cycle':
      if (renewalIso && !Number.isNaN(new Date(renewalIso).getTime())) {
        return renewalIso;
      }
      d.setMonth(d.getMonth() + 1);
      return d.toISOString();
    case 'credits_never_expire':
      d.setFullYear(d.getFullYear() + 5);
      return d.toISOString();
  }
}

export function advanceRenewalDate(
  currentIso: string,
  cycle: BillingCycle
): string {
  const d = new Date(currentIso);
  if (Number.isNaN(d.getTime())) return new Date().toISOString();
  switch (cycle) {
    case 'weekly':
      d.setDate(d.getDate() + 7);
      break;
    case 'annual':
      d.setFullYear(d.getFullYear() + 1);
      break;
    case 'monthly':
    default:
      d.setMonth(d.getMonth() + 1);
      break;
  }
  return d.toISOString();
}

export function getQuotaRatio(window: QuotaWindow): number {
  if (window.limit === null || window.limit <= 0) return 0;
  return Math.max(0, Math.min(1, window.used / window.limit));
}

export function getPrimaryQuotaWindow(
  sub: AISubscription
): QuotaWindow | undefined {
  if (!sub.quotaWindows.length) return undefined;
  const bounded = sub.quotaWindows.filter((q) => q.limit !== null && q.limit > 0);
  if (!bounded.length) return sub.quotaWindows[0];
  return bounded.reduce((worst, cur) =>
    getQuotaRatio(cur) > getQuotaRatio(worst) ? cur : worst
  );
}

export function getQuotaSeverity(ratio: number): 'ok' | 'warn' | 'critical' {
  if (ratio >= 0.9) return 'critical';
  if (ratio >= 0.7) return 'warn';
  return 'ok';
}

export function formatCountdown(
  targetIso: string,
  lang: Language,
  now: Date = new Date()
): string {
  const ms = new Date(targetIso).getTime() - now.getTime();
  if (Number.isNaN(ms)) return lang === 'ar' ? 'غير محدد' : 'N/A';
  if (ms <= 0) return lang === 'ar' ? 'يتجدد الآن' : 'Resetting now';

  const totalMinutes = Math.floor(ms / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 365) {
    return lang === 'ar' ? 'لا تنتهي' : 'No expiry';
  }
  if (days >= 1) {
    return lang === 'ar'
      ? `خلال ${days} يوم${hours > 0 ? ` و${hours} س` : ''}`
      : `in ${days}d${hours > 0 ? ` ${hours}h` : ''}`;
  }
  if (hours >= 1) {
    return lang === 'ar'
      ? `خلال ${hours} س و${minutes} د`
      : `in ${hours}h ${minutes}m`;
  }
  return lang === 'ar' ? `خلال ${Math.max(1, minutes)} د` : `in ${Math.max(1, minutes)}m`;
}

export function formatCurrency(amount: number, currency: CurrencyCode): string {
  const rounded = Number.isInteger(amount) ? amount.toFixed(0) : amount.toFixed(2);
  switch (currency) {
    case 'USD':
      return `$${rounded}`;
    case 'EUR':
      return `€${rounded}`;
    case 'SAR':
      return `${rounded} SAR`;
    case 'EGP':
      return `${rounded} EGP`;
  }
}

export function formatNumberCompact(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 10_000) return `${(num / 1_000).toFixed(1)}K`;
  if (Number.isInteger(num)) return num.toLocaleString('en-US');
  return num.toFixed(2);
}

export function formatShortDate(iso: string, lang: Language): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

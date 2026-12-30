import { AI_CATALOG } from '../data/aiCatalog';
import {
  AISubscription,
  BillingCycle,
  CatalogTool,
  CurrencyCode,
  EmailEvidence,
  ParsedEmailSignal,
  QuotaWindow,
} from '../types';
import { advanceRenewalDate, computeNextResetIso } from './quotaMath';

export interface RawEmailInput {
  messageId: string;
  sender: string;
  subject: string;
  body: string;
  receivedAt: string; // ISO
}

const CURRENCY_PATTERNS: { code: CurrencyCode; regex: RegExp }[] = [
  { code: 'USD', regex: /(?:US\$|\$|USD)\s*(\d{1,5}(?:[.,]\d{1,2})?)/i },
  { code: 'EUR', regex: /(?:€|EUR)\s*(\d{1,5}(?:[.,]\d{1,2})?)/i },
  { code: 'EGP', regex: /(?:EGP|ج\.م|LE)\s*(\d{1,6}(?:[.,]\d{1,2})?)/i },
  { code: 'SAR', regex: /(?:SAR|ر\.س)\s*(\d{1,5}(?:[.,]\d{1,2})?)/i },
];

const SUFFIX_CURRENCY_PATTERNS: { code: CurrencyCode; regex: RegExp }[] = [
  { code: 'USD', regex: /(\d{1,5}(?:[.,]\d{1,2})?)\s*(?:USD|\$)/i },
  { code: 'EUR', regex: /(\d{1,5}(?:[.,]\d{1,2})?)\s*(?:EUR|€)/i },
  { code: 'EGP', regex: /(\d{1,6}(?:[.,]\d{1,2})?)\s*(?:EGP|ج\.م)/i },
  { code: 'SAR', regex: /(\d{1,5}(?:[.,]\d{1,2})?)\s*(?:SAR|ر\.س)/i },
];

function extractEmailDomain(sender: string): string {
  const emailMatch = sender.match(/<([^>]+)>/) || sender.match(/([^\s<>]+@[^\s<>]+)/);
  const address = (emailMatch ? emailMatch[1] : sender).trim().toLowerCase();
  const atIndex = address.lastIndexOf('@');
  return atIndex >= 0 ? address.slice(atIndex + 1) : address;
}

function matchCatalogTool(sender: string, subject: string, body: string): CatalogTool | null {
  const domain = extractEmailDomain(sender);
  const haystack = `${subject}\n${body}`.toLowerCase();

  // Pass 1: exact sender domain match (excluding generic billing processors like stripe.com unless keywords match)
  for (const tool of AI_CATALOG) {
    const nonGeneric = tool.senderDomains.filter((d) => d !== 'stripe.com');
    const domainHit = nonGeneric.some(
      (d) => domain === d || domain.endsWith(`.${d}`)
    );
    if (domainHit) {
      // Disambiguate google.com so normal Google emails don't trigger Gemini
      if (tool.id === 'gemini') {
        const geminiHit = tool.subjectKeywords.some((k) => haystack.includes(k));
        if (!geminiHit) continue;
      }
      if (tool.id === 'copilot') {
        if (!haystack.includes('copilot')) continue;
      }
      if (tool.id === 'vercel_v0') {
        if (!haystack.includes('v0') && !haystack.includes('vercel')) continue;
      }
      return tool;
    }
  }

  // Pass 2: generic payment processor (Stripe / Paddle / Google Play) + explicit AI brand keyword
  if (
    domain.includes('stripe.com') ||
    domain.includes('paddle.com') ||
    domain.includes('lemonsqueezy.com')
  ) {
    for (const tool of AI_CATALOG) {
      const strongMatch =
        haystack.includes(tool.name.toLowerCase()) ||
        haystack.includes(tool.vendor.toLowerCase()) ||
        tool.subjectKeywords.some((kw) => kw.length >= 5 && haystack.includes(kw));
      if (strongMatch) return tool;
    }
  }

  return null;
}

function detectSignalType(subject: string, body: string): EmailEvidence['signalType'] {
  const text = `${subject} ${body}`.toLowerCase();
  if (/(cancel|canceled|cancelled|will end|subscription ended|إلغاء)/i.test(text)) {
    return 'cancellation';
  }
  if (/(limit reached|quota|usage alert|80%|90%|100%|running low|low balance|credit balance|تجاوزت|اقتربت)/i.test(text)) {
    return 'quota_alert';
  }
  if (/(receipt|invoice|payment succeeded|thank you for your payment|amount paid|charged|order confirmation|فاتورة|إيصال|تم الدفع)/i.test(text)) {
    return 'receipt';
  }
  if (/(will renew|upcoming renewal|renews on|next billing|تجديد قادم|سيتم التجديد)/i.test(text)) {
    return 'renewal_reminder';
  }
  return 'welcome';
}

function extractPriceAndCurrency(text: string): {
  price?: number;
  currency?: CurrencyCode;
} {
  // Prefer total / amount paid lines if available
  const totalLine = text
    .split(/\r?\n/)
    .find((line) => /(total|amount paid|charged|subtotal|billed|الإجمالي|المبلغ)/i.test(line));
  const candidates = totalLine ? [totalLine, text] : [text];

  for (const snippet of candidates) {
    for (const { code, regex } of CURRENCY_PATTERNS) {
      const m = snippet.match(regex);
      if (m) {
        const val = parseFloat(m[1].replace(',', ''));
        if (Number.isFinite(val) && val > 0 && val < 5000) {
          return { price: val, currency: code };
        }
      }
    }
    for (const { code, regex } of SUFFIX_CURRENCY_PATTERNS) {
      const m = snippet.match(regex);
      if (m) {
        const val = parseFloat(m[1].replace(',', ''));
        if (Number.isFinite(val) && val > 0 && val < 5000) {
          return { price: val, currency: code };
        }
      }
    }
  }
  return {};
}

function detectBillingCycle(text: string): BillingCycle | undefined {
  const lower = text.toLowerCase();
  if (/(top[\s-]?up|credit purchase|credits added|pay[\s-]?as[\s-]?you[\s-]?go|balance added)/i.test(lower)) {
    return 'payg';
  }
  if (/(annual|yearly|per year|\/year|\/yr|سنوي)/i.test(lower)) {
    return 'annual';
  }
  if (/(weekly|per week|\/week|أسبوعي)/i.test(lower)) {
    return 'weekly';
  }
  if (/(monthly|per month|\/month|\/mo|every month|شهري)/i.test(lower)) {
    return 'monthly';
  }
  return undefined;
}

function detectPlanName(tool: CatalogTool, text: string): string | undefined {
  const lower = text.toLowerCase();
  const specificPlans = [
    'Max 20x',
    'Max 5x',
    'AI Ultra',
    'AI Pro',
    'Google AI Pro',
    'Business',
    'Enterprise',
    'Team',
    'Creator',
    'Standard',
    'Starter',
    'Premium',
    'Core',
    'Plus',
    'Pro',
  ];
  for (const plan of specificPlans) {
    const escaped = plan.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(text)) {
      return plan;
    }
  }
  if (lower.includes('top up') || lower.includes('credits')) {
    return tool.defaultPlans[0]?.name ?? 'Pay-As-You-Go';
  }
  return tool.defaultPlans[0]?.name;
}

const MONTH_MAP: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

function parseExplicitRenewalDate(text: string, fallbackCycle: BillingCycle, receivedAt: string): string | undefined {
  // Match phrases like "renews on Jan 25, 2027" or "next billing date: 2027-01-25"
  const isoMatch = text.match(
    /(?:renew(?:s|al)?\s*(?:on|date)?|next\s+billing\s*(?:date)?|billing\s+date)[:\s]*(\d{4}-\d{2}-\d{2})/i
  );
  if (isoMatch) {
    const d = new Date(`${isoMatch[1]}T09:00:00Z`);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }

  const namedDate = text.match(
    /(?:renew(?:s|al)?\s*(?:on|date)?|next\s+billing\s*(?:date)?|expires?\s+on)[:\s]*([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})/i
  );
  if (namedDate) {
    const monthIdx = MONTH_MAP[namedDate[1].toLowerCase()];
    const day = parseInt(namedDate[2], 10);
    const year = parseInt(namedDate[3], 10);
    if (monthIdx !== undefined && day >= 1 && day <= 31) {
      return new Date(Date.UTC(year, monthIdx, day, 9, 0, 0)).toISOString();
    }
  }

  if (fallbackCycle === 'monthly' || fallbackCycle === 'annual' || fallbackCycle === 'weekly') {
    return advanceRenewalDate(receivedAt, fallbackCycle);
  }
  return undefined;
}

function extractQuotaAlertPct(text: string): number | undefined {
  const m = text.match(/\b(50|75|80|85|90|95|100)%\s*(?:of\s+(?:your\s+)?(?:monthly|daily|api|quota|usage|credits|limit)|used)/i);
  if (m) return parseInt(m[1], 10);
  if (/(limit reached|quota exceeded|out of credits|0 credits remaining)/i.test(text)) {
    return 100;
  }
  return undefined;
}

/**
 * Parses a single email locally on-device and discards the raw body immediately.
 * Never persists passwords, links, or full email HTML.
 */
export function parseEmailToSignal(input: RawEmailInput): ParsedEmailSignal | null {
  const tool = matchCatalogTool(input.sender, input.subject, input.body);
  if (!tool) return null;

  const combined = `${input.subject}\n${input.body}`;
  const signalType = detectSignalType(input.subject, input.body);

  // Ignore unrelated marketing newsletters unless they carry billing/quota/renewal signals
  const hasBillingWord = /(receipt|invoice|subscription|renew|charged|payment|quota|limit|credit|billing|plan|فاتورة|اشتراك|تجديد)/i.test(
    combined
  );
  if (!hasBillingWord && signalType === 'welcome') {
    return null;
  }

  const { price, currency } = extractPriceAndCurrency(combined);
  const billingCycle = detectBillingCycle(combined) ?? tool.defaultPlans[0]?.billingCycle;
  const planName = detectPlanName(tool, combined);
  const nextRenewalAt = billingCycle
    ? parseExplicitRenewalDate(combined, billingCycle, input.receivedAt)
    : undefined;
  const quotaAlertPct = signalType === 'quota_alert' ? extractQuotaAlertPct(combined) : undefined;

  let confidence = 0.55;
  if (price !== undefined) confidence += 0.2;
  if (signalType === 'receipt' || signalType === 'renewal_reminder' || signalType === 'quota_alert') {
    confidence += 0.15;
  }
  if (planName) confidence += 0.1;

  return {
    messageId: input.messageId,
    catalogId: tool.id,
    toolName: tool.name,
    vendor: tool.vendor,
    sender: input.sender,
    subject: input.subject.slice(0, 140),
    receivedAt: input.receivedAt,
    signalType,
    planName,
    price,
    currency,
    billingCycle,
    nextRenewalAt,
    quotaAlertPct,
    confidence: Math.min(0.99, Number(confidence.toFixed(2))),
  };
}

/**
 * Merges newly parsed email signals into the user's local subscription list
 * without overwriting live API quotas or manual adjustments unnecessarily.
 */
export function mergeSignalsIntoSubscriptions(
  existing: AISubscription[],
  signals: ParsedEmailSignal[]
): AISubscription[] {
  const map = new Map<string, AISubscription>();
  existing.forEach((s) => map.set(s.catalogId ?? s.id, { ...s }));

  // Process oldest -> newest so newer invoices/cancellations win
  const sorted = [...signals].sort(
    (a, b) => new Date(a.receivedAt).getTime() - new Date(b.receivedAt).getTime()
  );

  for (const sig of sorted) {
    const catalog = AI_CATALOG.find((c) => c.id === sig.catalogId);
    if (!catalog) continue;

    const evidence: EmailEvidence = {
      messageId: sig.messageId,
      sender: sig.sender,
      subject: sig.subject,
      receivedAt: sig.receivedAt,
      signalType: sig.signalType,
      confidence: sig.confidence,
    };

    const current = map.get(catalog.id);
    if (!current) {
      const planTemplate =
        catalog.defaultPlans.find(
          (p) => sig.planName && p.name.toLowerCase() === sig.planName.toLowerCase()
        ) ?? catalog.defaultPlans[0];

      const cycle = sig.billingCycle ?? planTemplate.billingCycle;
      const nextRenewalAt =
        sig.nextRenewalAt ?? advanceRenewalDate(sig.receivedAt, cycle);

      const quotaWindows: QuotaWindow[] = planTemplate.quotas.map((q) => ({
        ...q,
        used:
          sig.quotaAlertPct && q.limit
            ? Math.round((q.limit * sig.quotaAlertPct) / 100)
            : 0,
        nextResetAt: computeNextResetIso(q.resetCycle, nextRenewalAt),
      }));

      map.set(catalog.id, {
        id: `sub-${catalog.id}`,
        catalogId: catalog.id,
        name: catalog.name,
        vendor: catalog.vendor,
        category: catalog.category,
        accentColor: catalog.accentColor,
        badgeText: catalog.badgeText,
        planName: sig.planName ?? planTemplate.name,
        status: sig.signalType === 'cancellation' ? 'canceling' : 'active',
        price: sig.price ?? planTemplate.price,
        currency: sig.currency ?? planTemplate.currency,
        billingCycle: cycle,
        lastBilledAt: sig.signalType === 'receipt' ? sig.receivedAt : undefined,
        nextRenewalAt,
        autoRenew: sig.signalType !== 'cancellation',
        sources: ['gmail_oauth'],
        liveApiProvider: catalog.liveApiProvider,
        quotaWindows,
        emailEvidence: [evidence],
        alertsEnabled: true,
        updatedAt: new Date().toISOString(),
      });
    } else {
      const evidenceList = current.emailEvidence ? [...current.emailEvidence] : [];
      if (!evidenceList.some((e) => e.messageId === evidence.messageId)) {
        evidenceList.unshift(evidence);
      }

      const sources = current.sources.includes('gmail_oauth')
        ? current.sources
        : [...current.sources, 'gmail_oauth' as const];

      const updated: AISubscription = {
        ...current,
        sources,
        emailEvidence: evidenceList.slice(0, 8),
        updatedAt: new Date().toISOString(),
      };

      if (sig.signalType === 'cancellation') {
        updated.status = 'canceling';
        updated.autoRenew = false;
      } else if (sig.signalType === 'receipt' || sig.signalType === 'renewal_reminder') {
        updated.status = 'active';
        if (sig.planName) updated.planName = sig.planName;
        if (sig.price !== undefined) updated.price = sig.price;
        if (sig.currency) updated.currency = sig.currency;
        if (sig.billingCycle) updated.billingCycle = sig.billingCycle;
        if (sig.signalType === 'receipt') updated.lastBilledAt = sig.receivedAt;
        if (sig.nextRenewalAt) updated.nextRenewalAt = sig.nextRenewalAt;
      } else if (sig.signalType === 'quota_alert' && sig.quotaAlertPct !== undefined) {
        updated.quotaWindows = updated.quotaWindows.map((q, idx) =>
          idx === 0 && q.limit !== null && !q.isLiveSynced
            ? { ...q, used: Math.max(q.used, Math.round((q.limit * sig.quotaAlertPct!) / 100)) }
            : q
        );
      }

      map.set(catalog.id, updated);
    }
  }

  return Array.from(map.values());
}

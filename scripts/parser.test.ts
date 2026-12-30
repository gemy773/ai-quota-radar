import {
  mergeSignalsIntoSubscriptions,
  parseEmailToSignal,
} from '../src/services/emailParser';
import {
  computeTotalMonthlySpend,
  getQuotaRatio,
  getQuotaSeverity,
  normalizeMonthlyPrice,
} from '../src/services/quotaMath';
import { ParsedEmailSignal } from '../src/types';

function assertEq<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function assertOk<T>(value: T | null | undefined, label: string): T {
  if (value === null || value === undefined) {
    throw new Error(`${label}: expected non-null value`);
  }
  return value;
}

let passed = 0;

function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
}

test('parses OpenAI ChatGPT Plus receipt accurately', () => {
  const sig = assertOk(
    parseEmailToSignal({
      messageId: 'm1',
      sender: 'OpenAI <receipts@openai.com>',
      subject: 'Your receipt from OpenAI (#1234-5678)',
      body: 'ChatGPT Plus Subscription\nTotal: $20.00 USD monthly\nRenews on 2027-01-25',
      receivedAt: '2026-12-25T10:00:00Z',
    }),
    'OpenAI signal'
  );
  assertEq(sig.catalogId, 'chatgpt', 'catalogId');
  assertEq(sig.planName, 'Plus', 'planName');
  assertEq(sig.price, 20, 'price');
  assertEq(sig.currency, 'USD', 'currency');
  assertEq(sig.billingCycle, 'monthly', 'billingCycle');
  assertEq(sig.signalType, 'receipt', 'signalType');
  assertEq(sig.nextRenewalAt, '2027-01-25T09:00:00.000Z', 'nextRenewalAt');
});

test('parses Anthropic Claude Pro invoice accurately', () => {
  const sig = assertOk(
    parseEmailToSignal({
      messageId: 'm2',
      sender: 'Anthropic Billing <billing@anthropic.com>',
      subject: 'Claude Pro monthly invoice',
      body: 'Amount paid: $20.00 per month. Next billing date: Jan 29, 2027.',
      receivedAt: '2026-12-29T10:00:00Z',
    }),
    'Claude signal'
  );
  assertEq(sig.catalogId, 'claude', 'catalogId');
  assertEq(sig.planName, 'Pro', 'planName');
  assertEq(sig.price, 20, 'price');
  assertEq(sig.nextRenewalAt, '2027-01-29T09:00:00.000Z', 'nextRenewalAt');
});

test('parses OpenRouter 80% quota alert', () => {
  const sig = assertOk(
    parseEmailToSignal({
      messageId: 'm3',
      sender: 'OpenRouter <alerts@openrouter.ai>',
      subject: 'Usage alert: 80% of your credits used',
      body: 'You have used 80% of your credits on OpenRouter.',
      receivedAt: '2026-12-30T08:00:00Z',
    }),
    'OpenRouter signal'
  );
  assertEq(sig.catalogId, 'openrouter', 'catalogId');
  assertEq(sig.signalType, 'quota_alert', 'signalType');
  assertEq(sig.quotaAlertPct, 80, 'quotaAlertPct');
});

test('parses ElevenLabs Creator receipt with EGP currency', () => {
  const sig = assertOk(
    parseEmailToSignal({
      messageId: 'm4',
      sender: 'ElevenLabs <billing@elevenlabs.io>',
      subject: 'Your ElevenLabs Creator subscription receipt',
      body: 'Total charged: EGP 1089.00 monthly.',
      receivedAt: '2026-12-20T08:00:00Z',
    }),
    'ElevenLabs signal'
  );
  assertEq(sig.catalogId, 'elevenlabs', 'catalogId');
  assertEq(sig.currency, 'EGP', 'currency');
  assertEq(sig.price, 1089, 'price');
});

test('parses Stripe-proxied Cursor receipt', () => {
  const sig = assertOk(
    parseEmailToSignal({
      messageId: 'm5',
      sender: 'Cursor <invoice+statements@stripe.com>',
      subject: 'Your receipt from Cursor #8821',
      body: 'Cursor Pro Plan — Total: $20.00 USD / month',
      receivedAt: '2026-12-18T08:00:00Z',
    }),
    'Cursor signal'
  );
  assertEq(sig.catalogId, 'cursor', 'catalogId');
  assertEq(sig.price, 20, 'price');
});

test('ignores unrelated promotional emails', () => {
  const sig = parseEmailToSignal({
    messageId: 'noise1',
    sender: 'Promo <deals@shoes.example>',
    subject: '50% off winter boots!',
    body: 'Limited time offer.',
    receivedAt: '2026-12-28T08:00:00Z',
  });
  assertEq(sig, null, 'promo should be null');
});

test('ignores regular Google emails unrelated to Gemini', () => {
  const sig = parseEmailToSignal({
    messageId: 'noise2',
    sender: 'Google <no-reply@google.com>',
    subject: 'Security alert: new sign-in on Chrome',
    body: 'We noticed a new sign-in to your Google Account.',
    receivedAt: '2026-12-28T08:00:00Z',
  });
  assertEq(sig, null, 'google security email should be null');
});

test('parses cancellation signals and updates existing subscription', () => {
  const receipt = assertOk(
    parseEmailToSignal({
      messageId: 'c1',
      sender: 'Midjourney <billing@midjourney.com>',
      subject: 'Midjourney Standard Receipt',
      body: 'Total: $30.00 USD monthly.',
      receivedAt: '2026-12-01T08:00:00Z',
    }),
    'receipt'
  );
  const cancel = assertOk(
    parseEmailToSignal({
      messageId: 'c2',
      sender: 'Midjourney <billing@midjourney.com>',
      subject: 'Your Midjourney subscription has been canceled',
      body: 'Your subscription will end on Jan 1, 2027.',
      receivedAt: '2026-12-20T08:00:00Z',
    }),
    'cancel'
  );

  const merged = mergeSignalsIntoSubscriptions([], [receipt, cancel]);
  assertEq(merged.length, 1, 'merged count');
  assertEq(merged[0].status, 'canceling', 'status');
  assertEq(merged[0].autoRenew, false, 'autoRenew');
});

test('normalizes monthly spend and quota severity accurately', () => {
  assertEq(normalizeMonthlyPrice(120, 'annual'), 10, 'annual normalized');
  assertEq(normalizeMonthlyPrice(50, 'payg'), 0, 'payg normalized');

  const sub = mergeSignalsIntoSubscriptions([], [
    assertOk(
      parseEmailToSignal({
        messageId: 's1',
        sender: 'OpenAI <receipts@openai.com>',
        subject: 'OpenAI Receipt',
        body: 'ChatGPT Plus Total: $20.00 USD monthly',
        receivedAt: '2026-12-25T08:00:00Z',
      }),
      'openai sub'
    ) as ParsedEmailSignal,
  ]);

  assertEq(computeTotalMonthlySpend(sub, 'USD'), 20, 'monthly spend');
  assertEq(
    getQuotaSeverity(
      getQuotaRatio({ ...sub[0].quotaWindows[0], used: 75, limit: 100 })
    ),
    'warn',
    'warn severity'
  );
  assertEq(
    getQuotaSeverity(
      getQuotaRatio({ ...sub[0].quotaWindows[0], used: 95, limit: 100 })
    ),
    'critical',
    'critical severity'
  );
});

console.log(`\nALL ${passed} TESTS PASSED`);

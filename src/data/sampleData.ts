import { AISubscription } from '../types';
import { RawEmailInput } from '../services/emailParser';

function addDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

function addHours(hours: number): string {
  const d = new Date();
  d.setHours(d.getHours() + hours);
  return d.toISOString();
}

function daysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

export function createDemoSubscriptions(): AISubscription[] {
  return [
    {
      id: 'sub-chatgpt',
      catalogId: 'chatgpt',
      name: 'ChatGPT',
      vendor: 'OpenAI',
      category: 'llm',
      accentColor: '#10A37F',
      badgeText: 'GPT',
      planName: 'Plus',
      status: 'active',
      price: 20,
      currency: 'USD',
      billingCycle: 'monthly',
      lastBilledAt: daysAgo(27),
      nextRenewalAt: addDays(3),
      autoRenew: true,
      sources: ['gmail_oauth', 'demo'],
      liveApiProvider: 'openai_admin',
      quotaWindows: [
        {
          id: 'gpt-reasoning',
          labelAr: 'نافذة الاستخدام (3 ساعات)',
          labelEn: '3-Hour Reasoning Window',
          unit: 'msgs',
          used: 58,
          limit: 80,
          resetCycle: 'rolling_3h',
          nextResetAt: addHours(1.4),
          notesAr: 'نافذة متجددة كل 3 ساعات (تقديري)',
          notesEn: 'Rolling 3-hour cap (estimated)',
        },
        {
          id: 'gpt-deep',
          labelAr: 'Deep Research الشهري',
          labelEn: 'Monthly Deep Research',
          unit: 'runs',
          used: 19,
          limit: 25,
          resetCycle: 'monthly',
          nextResetAt: addDays(3),
        },
      ],
      emailEvidence: [
        {
          messageId: 'demo-msg-openai-1',
          sender: 'OpenAI Billing <receipts@openai.com>',
          subject: 'Your receipt from OpenAI (#2481-9920)',
          receivedAt: daysAgo(27),
          signalType: 'receipt',
          confidence: 0.96,
        },
      ],
      alertsEnabled: true,
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'sub-claude',
      catalogId: 'claude',
      name: 'Claude',
      vendor: 'Anthropic',
      category: 'llm',
      accentColor: '#D97757',
      badgeText: 'CL',
      planName: 'Pro',
      status: 'active',
      price: 20,
      currency: 'USD',
      billingCycle: 'monthly',
      lastBilledAt: daysAgo(18),
      nextRenewalAt: addDays(12),
      autoRenew: true,
      sources: ['gmail_oauth', 'demo'],
      liveApiProvider: 'anthropic_admin',
      quotaWindows: [
        {
          id: 'claude-5h',
          labelAr: 'نافذة الاستخدام (5 ساعات)',
          labelEn: '5-Hour Usage Window',
          unit: 'msgs',
          used: 41,
          limit: 45,
          resetCycle: 'rolling_5h',
          nextResetAt: addHours(2.2),
          notesAr: 'قريب من الحد — يُصفّر قريبًا',
          notesEn: 'Near limit — resets soon',
        },
        {
          id: 'claude-weekly',
          labelAr: 'حد Claude Code الأسبوعي',
          labelEn: 'Weekly Claude Code Cap',
          unit: 'hrs',
          used: 18,
          limit: 40,
          resetCycle: 'weekly',
          nextResetAt: addDays(4),
        },
      ],
      emailEvidence: [
        {
          messageId: 'demo-msg-anthropic-1',
          sender: 'Anthropic <billing@anthropic.com>',
          subject: 'Claude Pro subscription invoice — $20.00',
          receivedAt: daysAgo(18),
          signalType: 'receipt',
          confidence: 0.95,
        },
      ],
      alertsEnabled: true,
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'sub-cursor',
      catalogId: 'cursor',
      name: 'Cursor',
      vendor: 'Anysphere',
      category: 'coding',
      accentColor: '#E5E7EB',
      badgeText: 'CR',
      planName: 'Pro',
      status: 'active',
      price: 20,
      currency: 'USD',
      billingCycle: 'monthly',
      lastBilledAt: daysAgo(24),
      nextRenewalAt: addDays(6),
      autoRenew: true,
      sources: ['gmail_oauth', 'demo'],
      quotaWindows: [
        {
          id: 'cursor-fast',
          labelAr: 'رصيد الموديلات السريعة',
          labelEn: 'Included Fast Pool',
          unit: 'USD',
          used: 14.5,
          limit: 20,
          resetCycle: 'billing_cycle',
          nextResetAt: addDays(6),
        },
      ],
      emailEvidence: [
        {
          messageId: 'demo-msg-cursor-1',
          sender: 'Cursor <billing@cursor.com>',
          subject: 'Cursor Pro Monthly Receipt ($20.00)',
          receivedAt: daysAgo(24),
          signalType: 'receipt',
          confidence: 0.94,
        },
      ],
      alertsEnabled: true,
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'sub-openrouter',
      catalogId: 'openrouter',
      name: 'OpenRouter',
      vendor: 'OpenRouter',
      category: 'api_router',
      accentColor: '#6366F1',
      badgeText: 'OR',
      planName: 'Pay-As-You-Go',
      status: 'active',
      price: 15,
      currency: 'USD',
      billingCycle: 'payg',
      lastBilledAt: daysAgo(14),
      nextRenewalAt: addDays(90),
      autoRenew: false,
      sources: ['gmail_oauth', 'live_api', 'demo'],
      liveApiProvider: 'openrouter',
      quotaWindows: [
        {
          id: 'or-credits',
          labelAr: 'رصيد الـ Credits المتبقي',
          labelEn: 'API Credit Balance',
          unit: 'USD',
          used: 11.4,
          limit: 15,
          resetCycle: 'credits_never_expire',
          nextResetAt: addDays(365 * 5),
          isLiveSynced: true,
          lastSyncedAt: new Date().toISOString(),
        },
      ],
      emailEvidence: [
        {
          messageId: 'demo-msg-or-1',
          sender: 'OpenRouter <receipts@openrouter.ai>',
          subject: 'Credits top up receipt — $15.00 USD',
          receivedAt: daysAgo(14),
          signalType: 'receipt',
          confidence: 0.92,
        },
      ],
      alertsEnabled: true,
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'sub-elevenlabs',
      catalogId: 'elevenlabs',
      name: 'ElevenLabs',
      vendor: 'ElevenLabs',
      category: 'audio',
      accentColor: '#F97316',
      badgeText: '11',
      planName: 'Creator',
      status: 'active',
      price: 22,
      currency: 'USD',
      billingCycle: 'monthly',
      lastBilledAt: daysAgo(10),
      nextRenewalAt: addDays(20),
      autoRenew: true,
      sources: ['gmail_oauth', 'live_api', 'demo'],
      liveApiProvider: 'elevenlabs',
      quotaWindows: [
        {
          id: 'el-chars',
          labelAr: 'الحروف الشهرية المتاحة',
          labelEn: 'Monthly Characters',
          unit: 'chars',
          used: 38200,
          limit: 100000,
          resetCycle: 'billing_cycle',
          nextResetAt: addDays(20),
          isLiveSynced: true,
          lastSyncedAt: new Date().toISOString(),
        },
      ],
      emailEvidence: [
        {
          messageId: 'demo-msg-el-1',
          sender: 'ElevenLabs <billing@elevenlabs.io>',
          subject: 'Your ElevenLabs Creator receipt ($22.00)',
          receivedAt: daysAgo(10),
          signalType: 'receipt',
          confidence: 0.95,
        },
      ],
      alertsEnabled: true,
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'sub-gemini',
      catalogId: 'gemini',
      name: 'Gemini AI Pro',
      vendor: 'Google',
      category: 'llm',
      accentColor: '#4285F4',
      badgeText: 'GM',
      planName: 'Google AI Pro',
      status: 'active',
      price: 19.99,
      currency: 'USD',
      billingCycle: 'monthly',
      lastBilledAt: daysAgo(29),
      nextRenewalAt: addDays(1),
      autoRenew: true,
      sources: ['gmail_oauth', 'demo'],
      quotaWindows: [
        {
          id: 'gemini-deep',
          labelAr: 'Deep Research يوميًا',
          labelEn: 'Daily Deep Research',
          unit: 'runs',
          used: 6,
          limit: 20,
          resetCycle: 'daily',
          nextResetAt: addHours(8.5),
        },
        {
          id: 'gemini-video',
          labelAr: 'توليد فيديو (AI Credits)',
          labelEn: 'Video AI Credits',
          unit: 'credits',
          used: 420,
          limit: 1000,
          resetCycle: 'monthly',
          nextResetAt: addDays(1),
        },
      ],
      emailEvidence: [
        {
          messageId: 'demo-msg-gemini-1',
          sender: 'Google Payments <payments-noreply@google.com>',
          subject: 'Google One AI Pro monthly renewal reminder',
          receivedAt: daysAgo(2),
          signalType: 'renewal_reminder',
          confidence: 0.93,
        },
      ],
      alertsEnabled: true,
      updatedAt: new Date().toISOString(),
    },
  ];
}

/**
 * Simulated Gmail messages used ONLY when the user taps "Test Demo Scan"
 * to see the exact real on-device parser in action without connecting Google yet.
 */
export function getDemoRawEmails(): RawEmailInput[] {
  return [
    {
      messageId: 'sim-midjourney-01',
      sender: 'Midjourney Billing <billing@midjourney.com>',
      subject: 'Your receipt from Midjourney Standard Plan',
      body: 'Thank you for your payment. Total: $30.00 USD monthly. Next billing date: 2027-01-24.',
      receivedAt: daysAgo(6),
    },
    {
      messageId: 'sim-perplexity-02',
      sender: 'Perplexity <receipts@perplexity.ai>',
      subject: 'Perplexity Pro Subscription Confirmed',
      body: 'Amount paid: $20.00 USD per month. Your subscription renews on Jan 28, 2027.',
      receivedAt: daysAgo(3),
    },
    {
      messageId: 'sim-copilot-03',
      sender: 'GitHub <noreply@github.com>',
      subject: 'GitHub Copilot Pro receipt',
      body: 'You were charged $10.00 USD for GitHub Copilot Pro monthly plan.',
      receivedAt: daysAgo(11),
    },
    {
      messageId: 'sim-openrouter-alert',
      sender: 'OpenRouter <alerts@openrouter.ai>',
      subject: 'Usage alert: 80% of your credits used',
      body: 'You have used 80% of your credits on OpenRouter. Consider adding a top up.',
      receivedAt: daysAgo(1),
    },
    {
      messageId: 'sim-noise-promo',
      sender: 'Marketing <news@example.com>',
      subject: 'Big weekend sale — 50% off shoes',
      body: 'Check out our newest sneaker collection.',
      receivedAt: daysAgo(2),
    },
  ];
}

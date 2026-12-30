import { LiveApiProvider, LiveQuotaSyncResult } from '../types';

export interface ProviderMeta {
  provider: LiveApiProvider;
  label: string;
  keyHintAr: string;
  keyHintEn: string;
  placeholder: string;
  docsUrl: string;
  endpointSummary: string;
}

export const API_PROVIDERS: ProviderMeta[] = [
  {
    provider: 'openrouter',
    label: 'OpenRouter',
    keyHintAr: 'يعرض الرصيد المتبقي والاستهلاك الفعلي بدقة. استخدم مفتاح Provisioning أو API Key.',
    keyHintEn: 'Shows exact remaining credits & spend directly from OpenRouter.',
    placeholder: 'sk-or-v1-...',
    docsUrl: 'https://openrouter.ai/settings/keys',
    endpointSummary: 'GET https://openrouter.ai/api/v1/credits',
  },
  {
    provider: 'elevenlabs',
    label: 'ElevenLabs',
    keyHintAr: 'يجلب عدد الحروف المستخدمة والمتبقية وموعد التصفير الفعلي من حسابك.',
    keyHintEn: 'Fetches exact used/remaining characters and actual reset date.',
    placeholder: 'sk_...',
    docsUrl: 'https://elevenlabs.io/app/settings/api-keys',
    endpointSummary: 'GET https://api.elevenlabs.io/v1/user/subscription',
  },
  {
    provider: 'openai_admin',
    label: 'OpenAI API (Admin)',
    keyHintAr: 'مخصص لمراقبة تكلفة API (يتطلب Admin Key بصلاحية قراءة التكاليف).',
    keyHintEn: 'For API organization spend (requires read-only Admin API key).',
    placeholder: 'sk-admin-...',
    docsUrl: 'https://platform.openai.com/settings/organization/admin-keys',
    endpointSummary: 'GET https://api.openai.com/v1/organization/costs',
  },
  {
    provider: 'anthropic_admin',
    label: 'Anthropic API (Admin)',
    keyHintAr: 'للتحقق من مفتاح Anthropic Admin وإعدادات متابعة الاستهلاك.',
    keyHintEn: 'Tracks Anthropic API workspace spend (requires Admin key).',
    placeholder: 'sk-ant-admin...',
    docsUrl: 'https://console.anthropic.com/settings/admin-keys',
    endpointSummary: 'GET https://api.anthropic.com/v1/organizations/cost_report',
  },
];

async function syncOpenRouter(apiKey: string): Promise<LiveQuotaSyncResult> {
  try {
    const res = await fetch('https://openrouter.ai/api/v1/credits', {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (res.ok) {
      const json = (await res.json()) as {
        data?: { total_credits?: number; total_usage?: number };
      };
      const total = json.data?.total_credits ?? 0;
      const used = json.data?.total_usage ?? 0;
      return {
        provider: 'openrouter',
        ok: true,
        used: Number(used.toFixed(2)),
        limit: Number(total.toFixed(2)),
        remainingCredits: Number(Math.max(0, total - used).toFixed(2)),
        unit: 'USD',
        currency: 'USD',
        messageAr: `تمت المزامنة: $${used.toFixed(2)} من $${total.toFixed(2)}`,
        messageEn: `Synced: $${used.toFixed(2)} of $${total.toFixed(2)} used`,
      };
    }

    // Fallback to key info endpoint
    const keyRes = await fetch('https://openrouter.ai/api/v1/auth/key', {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!keyRes.ok) {
      return {
        provider: 'openrouter',
        ok: false,
        messageAr: `تعذر التحقق من المفتاح (HTTP ${keyRes.status})`,
        messageEn: `Key verification failed (HTTP ${keyRes.status})`,
      };
    }
    const keyJson = (await keyRes.json()) as {
      data?: { usage?: number; limit?: number | null };
    };
    const used = keyJson.data?.usage ?? 0;
    const limit = keyJson.data?.limit ?? null;
    return {
      provider: 'openrouter',
      ok: true,
      used: Number(used.toFixed(2)),
      limit: limit !== null ? Number(limit.toFixed(2)) : null,
      unit: 'USD',
      messageAr: `تمت المزامنة بنجاح ($${used.toFixed(2)} مستخدم)`,
      messageEn: `Synced successfully ($${used.toFixed(2)} used)`,
    };
  } catch (err) {
    return {
      provider: 'openrouter',
      ok: false,
      messageAr: 'تعذر الاتصال بخادم OpenRouter',
      messageEn: err instanceof Error ? err.message : 'Network error',
    };
  }
}

async function syncElevenLabs(apiKey: string): Promise<LiveQuotaSyncResult> {
  try {
    const res = await fetch('https://api.elevenlabs.io/v1/user/subscription', {
      headers: { 'xi-api-key': apiKey },
    });
    if (!res.ok) {
      return {
        provider: 'elevenlabs',
        ok: false,
        messageAr: `فشل التحقق من مفتاح ElevenLabs (HTTP ${res.status})`,
        messageEn: `ElevenLabs key check failed (HTTP ${res.status})`,
      };
    }
    const data = (await res.json()) as {
      tier?: string;
      character_count?: number;
      character_limit?: number;
      next_character_count_reset_unix?: number;
    };
    const used = data.character_count ?? 0;
    const limit = data.character_limit ?? 0;
    const nextResetAt = data.next_character_count_reset_unix
      ? new Date(data.next_character_count_reset_unix * 1000).toISOString()
      : undefined;
    return {
      provider: 'elevenlabs',
      ok: true,
      used,
      limit,
      unit: 'chars',
      planName: data.tier
        ? data.tier.charAt(0).toUpperCase() + data.tier.slice(1)
        : undefined,
      nextResetAt,
      messageAr: `تمت المزامنة: ${used.toLocaleString()} / ${limit.toLocaleString()} حرف`,
      messageEn: `Synced: ${used.toLocaleString()} / ${limit.toLocaleString()} chars`,
    };
  } catch (err) {
    return {
      provider: 'elevenlabs',
      ok: false,
      messageAr: 'تعذر الاتصال بخادم ElevenLabs',
      messageEn: err instanceof Error ? err.message : 'Network error',
    };
  }
}

async function syncOpenAIAdmin(apiKey: string): Promise<LiveQuotaSyncResult> {
  try {
    const startOfMonth = new Date();
    startOfMonth.setUTCDate(1);
    startOfMonth.setUTCHours(0, 0, 0, 0);
    const startTime = Math.floor(startOfMonth.getTime() / 1000);

    const res = await fetch(
      `https://api.openai.com/v1/organization/costs?start_time=${startTime}&limit=31`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
      }
    );
    if (!res.ok) {
      return {
        provider: 'openai_admin',
        ok: false,
        messageAr: `يتطلب مفتاح Admin Key صالح (HTTP ${res.status})`,
        messageEn: `Requires valid OpenAI Admin key (HTTP ${res.status})`,
      };
    }
    const json = (await res.json()) as {
      data?: { results?: { amount?: { value?: number } }[] }[];
    };
    const totalUsd = (json.data ?? []).reduce((acc, bucket) => {
      const inner = (bucket.results ?? []).reduce(
        (s, r) => s + (r.amount?.value ?? 0),
        0
      );
      return acc + inner;
    }, 0);

    return {
      provider: 'openai_admin',
      ok: true,
      used: Number(totalUsd.toFixed(2)),
      limit: null,
      unit: 'USD',
      messageAr: `تكلفة الشهر الحالي: $${totalUsd.toFixed(2)}`,
      messageEn: `Current month API spend: $${totalUsd.toFixed(2)}`,
    };
  } catch (err) {
    return {
      provider: 'openai_admin',
      ok: false,
      messageAr: 'تعذر الاتصال بـ OpenAI Usage API',
      messageEn: err instanceof Error ? err.message : 'Network error',
    };
  }
}

async function syncAnthropicAdmin(
  apiKey: string
): Promise<LiveQuotaSyncResult> {
  try {
    const startOfMonth = new Date();
    startOfMonth.setUTCDate(1);
    startOfMonth.setUTCHours(0, 0, 0, 0);
    const url = `https://api.anthropic.com/v1/organizations/cost_report?starting_at=${encodeURIComponent(
      startOfMonth.toISOString()
    )}&bucket_width=1d`;
    const res = await fetch(url, {
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
    });
    if (!res.ok) {
      return {
        provider: 'anthropic_admin',
        ok: false,
        messageAr: `يتطلب مفتاح Anthropic Admin صالح (HTTP ${res.status})`,
        messageEn: `Requires valid Anthropic Admin key (HTTP ${res.status})`,
      };
    }
    const json = (await res.json()) as {
      data?: { results?: { amount?: string }[] }[];
    };
    const totalCents = (json.data ?? []).reduce((acc, b) => {
      return (
        acc +
        (b.results ?? []).reduce((s, r) => s + parseFloat(r.amount ?? '0'), 0)
      );
    }, 0);
    const totalUsd = totalCents / 100;
    return {
      provider: 'anthropic_admin',
      ok: true,
      used: Number(totalUsd.toFixed(2)),
      limit: null,
      unit: 'USD',
      messageAr: `تكلفة API هذا الشهر: $${totalUsd.toFixed(2)}`,
      messageEn: `API spend this month: $${totalUsd.toFixed(2)}`,
    };
  } catch (err) {
    return {
      provider: 'anthropic_admin',
      ok: false,
      messageAr: 'تعذر الاتصال بـ Anthropic Cost API',
      messageEn: err instanceof Error ? err.message : 'Network error',
    };
  }
}

export async function syncLiveQuota(
  provider: LiveApiProvider,
  apiKey: string
): Promise<LiveQuotaSyncResult> {
  const cleaned = apiKey.trim();
  if (!cleaned) {
    return {
      provider,
      ok: false,
      messageAr: 'أدخل مفتاح API أولاً',
      messageEn: 'Enter an API key first',
    };
  }
  switch (provider) {
    case 'openrouter':
      return syncOpenRouter(cleaned);
    case 'elevenlabs':
      return syncElevenLabs(cleaned);
    case 'openai_admin':
      return syncOpenAIAdmin(cleaned);
    case 'anthropic_admin':
      return syncAnthropicAdmin(cleaned);
  }
}

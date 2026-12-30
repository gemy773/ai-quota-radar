import { AI_CATALOG } from '../data/aiCatalog';
import { ParsedEmailSignal } from '../types';
import { parseEmailToSignal, RawEmailInput } from './emailParser';

const GMAIL_API_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';

/**
 * Builds the narrow, privacy-preserving Gmail search query so the app ONLY reads
 * AI subscription invoices, renewal reminders, and quota alert emails.
 */
export function buildNarrowGmailQuery(scanWindowDays: number = 180): string {
  const domains = Array.from(
    new Set(
      AI_CATALOG.flatMap((t) =>
        t.senderDomains.filter((d) => !d.includes('@') && d !== 'stripe.com')
      )
    )
  );
  const fromClause = domains.map((d) => `from:${d}`).join(' OR ');
  const keywordClause =
    '(invoice OR receipt OR subscription OR renewal OR quota OR credits OR "limit reached" OR "OpenAI" OR "Anthropic" OR "Cursor" OR "Midjourney")';
  return `newer_than:${scanWindowDays}d (${fromClause}) ${keywordClause}`;
}

interface GmailListResponse {
  messages?: { id: string; threadId: string }[];
}

interface GmailPayloadPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPayloadPart[];
}

interface GmailMessageResponse {
  id: string;
  internalDate?: string;
  snippet?: string;
  payload?: {
    headers?: { name: string; value: string }[];
    body?: { data?: string };
    parts?: GmailPayloadPart[];
    mimeType?: string;
  };
}

function decodeBase64Url(encoded?: string): string {
  if (!encoded) return '';
  const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  try {
    // React Native Hermes & Web both support atob or Buffer
    if (typeof atob === 'function') {
      const binary = atob(padded);
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      return new TextDecoder('utf-8').decode(bytes);
    }
    return '';
  } catch {
    return '';
  }
}

function extractPlainText(payload?: GmailMessageResponse['payload']): string {
  if (!payload) return '';
  const collect = (part: GmailPayloadPart): string => {
    if (part.mimeType === 'text/plain' && part.body?.data) {
      return decodeBase64Url(part.body.data);
    }
    if (part.parts?.length) {
      const plain = part.parts
        .map(collect)
        .filter(Boolean)
        .join('\n');
      if (plain) return plain;
    }
    if (part.body?.data && part.mimeType === 'text/html') {
      return decodeBase64Url(part.body.data).replace(/<[^>]+>/g, ' ');
    }
    return '';
  };
  return collect(payload);
}

function getHeader(
  headers: { name: string; value: string }[] | undefined,
  name: string
): string {
  return (
    headers?.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? ''
  );
}

export interface ScanProgress {
  phase: 'searching' | 'parsing' | 'done';
  foundMessages: number;
  processedMessages: number;
  detectedSignals: number;
}

export async function scanGmailForAISubscriptions(params: {
  accessToken: string;
  scanWindowDays?: number;
  onProgress?: (progress: ScanProgress) => void;
}): Promise<ParsedEmailSignal[]> {
  const query = buildNarrowGmailQuery(params.scanWindowDays ?? 180);
  params.onProgress?.({
    phase: 'searching',
    foundMessages: 0,
    processedMessages: 0,
    detectedSignals: 0,
  });

  const listUrl = `${GMAIL_API_BASE}/messages?maxResults=40&q=${encodeURIComponent(
    query
  )}`;
  const listRes = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${params.accessToken}` },
  });

  if (!listRes.ok) {
    throw new Error(`Gmail API list failed (${listRes.status})`);
  }

  const listData = (await listRes.json()) as GmailListResponse;
  const messages = listData.messages ?? [];
  const signals: ParsedEmailSignal[] = [];

  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    const msgRes = await fetch(`${GMAIL_API_BASE}/messages/${msg.id}?format=full`, {
      headers: { Authorization: `Bearer ${params.accessToken}` },
    });
    if (!msgRes.ok) continue;

    const fullMsg = (await msgRes.json()) as GmailMessageResponse;
    const sender = getHeader(fullMsg.payload?.headers, 'From');
    const subject = getHeader(fullMsg.payload?.headers, 'Subject');
    const receivedAt = fullMsg.internalDate
      ? new Date(parseInt(fullMsg.internalDate, 10)).toISOString()
      : new Date().toISOString();
    const bodyText =
      extractPlainText(fullMsg.payload) || fullMsg.snippet || '';

    const rawInput: RawEmailInput = {
      messageId: fullMsg.id,
      sender,
      subject,
      body: bodyText.slice(0, 6000),
      receivedAt,
    };

    const signal = parseEmailToSignal(rawInput);
    if (signal) {
      signals.push(signal);
    }

    params.onProgress?.({
      phase: 'parsing',
      foundMessages: messages.length,
      processedMessages: i + 1,
      detectedSignals: signals.length,
    });
  }

  params.onProgress?.({
    phase: 'done',
    foundMessages: messages.length,
    processedMessages: messages.length,
    detectedSignals: signals.length,
  });

  return signals;
}

import { createHmac, timingSafeEqual } from 'crypto';

/**
 * Nomba webhook signature verification.
 *
 * Per Nomba docs, the signature is NOT an HMAC over the raw request body.
 * It is an HMAC-SHA256 (hex) over a colon-joined string of nine fields, using
 * the signature key configured in the Nomba dashboard Developer section:
 *
 *   eventType:requestId:userId:walletId:transactionId:transactionType:transactionTime:responseCode:timestamp
 *
 * - The first eight values come from the webhook JSON payload.
 * - `timestamp` is taken from the `nomba-timestamp` request header.
 * - `responseCode` becomes an empty string when it is null or the literal "null".
 *
 * The signature itself arrives in the `nomba-signature` header.
 */

export interface NombaWebhookData {
  merchant?: { userId?: string; walletId?: string };
  transaction?: {
    transactionId?: string;
    type?: string;
    time?: string;
    responseCode?: string | null;
  };
  [key: string]: unknown;
}

export interface NombaWebhookPayload {
  event_type: string;
  requestId: string;
  data: NombaWebhookData;
  [key: string]: unknown;
}

function normalizeResponseCode(code: unknown): string {
  if (code === null || code === undefined) return '';
  const s = String(code);
  return s === 'null' ? '' : s;
}

/**
 * Build the exact colon-delimited string that Nomba signs.
 */
export function buildSignedString(
  payload: NombaWebhookPayload,
  timestamp: string,
): string {
  const tx = payload.data?.transaction ?? {};
  const merchant = payload.data?.merchant ?? {};
  return [
    payload.event_type ?? '',
    payload.requestId ?? '',
    merchant.userId ?? '',
    merchant.walletId ?? '',
    tx.transactionId ?? '',
    tx.type ?? '',
    tx.time ?? '',
    normalizeResponseCode(tx.responseCode),
    timestamp ?? '',
  ].join(':');
}

export function computeSignature(
  payload: NombaWebhookPayload,
  timestamp: string,
  signatureKey: string,
): string {
  const signed = buildSignedString(payload, timestamp);
  return createHmac('sha256', signatureKey).update(signed).digest('hex');
}

/**
 * Constant-time verification. Returns false on any mismatch or malformed input
 * rather than throwing, so the caller can ACK with 2XX without leaking detail.
 */
export function verifyNombaSignature(
  payload: NombaWebhookPayload,
  timestamp: string,
  providedSignature: string | undefined,
  signatureKey: string,
): boolean {
  if (!providedSignature || !signatureKey) return false;
  const expected = computeSignature(payload, timestamp, signatureKey);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(providedSignature, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

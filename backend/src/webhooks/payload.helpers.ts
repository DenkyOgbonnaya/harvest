import { nairaToKobo } from '../common/money';
import { NombaWebhookPayload } from './nomba-signature';

/**
 * Nomba's webhook payloads nest the credited amount and account identifiers in
 * slightly different places depending on product/event. These helpers extract
 * what Harvest needs defensively, so we are resilient to shape differences
 * between sandbox and production.
 */

function getPath(obj: unknown, path: string[]): unknown {
  let cur: unknown = obj;
  for (const key of path) {
    if (
      cur &&
      typeof cur === 'object' &&
      key in (cur as Record<string, unknown>)
    ) {
      cur = (cur as Record<string, unknown>)[key];
    } else {
      return undefined;
    }
  }
  return cur;
}

/** Extract the credited amount (major Naira units in the payload) as kobo. */
export function extractAmountKobo(payload: NombaWebhookPayload): bigint {
  const candidates: unknown[] = [
    getPath(payload, ['data', 'transaction', 'transactionAmount']),
    getPath(payload, ['data', 'transaction', 'amount']),
    getPath(payload, ['data', 'order', 'amount']),
    getPath(payload, ['data', 'amount']),
  ];
  for (const c of candidates) {
    const n = typeof c === 'string' ? Number(c) : (c as number);
    if (typeof n === 'number' && Number.isFinite(n) && n > 0) {
      return nairaToKobo(n);
    }
  }
  return 0n;
}

/**
 * Collect every string/number leaf value in the payload into a set, so we can
 * match the credited account against a cooperative's stored identifiers
 * (virtual account number, accountRef, walletId) without depending on the
 * exact field name Nomba uses.
 */
export function collectIdentifiers(payload: unknown): Set<string> {
  const out = new Set<string>();
  const visit = (node: unknown) => {
    if (node == null) return;
    if (typeof node === 'string' || typeof node === 'number') {
      out.add(String(node));
      return;
    }
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (typeof node === 'object') {
      Object.values(node as Record<string, unknown>).forEach(visit);
    }
  };
  visit(payload);
  return out;
}

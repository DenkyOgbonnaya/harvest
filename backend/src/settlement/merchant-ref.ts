import { createHash } from 'crypto';

/**
 * Deterministic, compact idempotency key for a farmer's payout within a
 * settlement. Same (requestId, farmerId) always yields the same ref, so a
 * retried payout can never create a second Nomba transfer.
 */
export function genMerchantTxRef(requestId: string, farmerId: string): string {
  const hash = createHash('sha256')
    .update(`${requestId}:${farmerId}`)
    .digest('hex')
    .slice(0, 32);
  return `hv_${hash}`;
}

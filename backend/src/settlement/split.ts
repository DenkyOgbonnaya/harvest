/**
 * Proportional split engine — the core correctness guarantee of Harvest.
 *
 * Splits an exact integer amount (kobo) across weighted participants using the
 * Largest Remainder Method so that the sum of all shares EXACTLY equals the
 * input amount: no kobo is ever created or lost, regardless of rounding.
 *
 * All math is done in BigInt to avoid floating-point error on money.
 */

export interface SplitInput {
  /** Stable identifier; also used as a deterministic tie-breaker. */
  id: string;
  /** Non-negative integer weight (e.g. produce contribution in kg x100). */
  weight: number;
}

export interface SplitShare {
  id: string;
  amountKobo: bigint;
}

export class SplitError extends Error {}

/**
 * @param grossKobo total amount to distribute, in kobo (>= 0)
 * @param participants weighted participants; total weight must be > 0
 * @returns one share per participant, in the same order, summing exactly to grossKobo
 */
export function splitProportionally(
  grossKobo: bigint,
  participants: SplitInput[],
): SplitShare[] {
  if (grossKobo < 0n) {
    throw new SplitError('grossKobo must be non-negative');
  }
  if (participants.length === 0) {
    throw new SplitError('cannot split among zero participants');
  }

  let totalWeight = 0n;
  for (const p of participants) {
    if (!Number.isInteger(p.weight) || p.weight < 0) {
      throw new SplitError(`invalid weight for ${p.id}: ${p.weight}`);
    }
    totalWeight += BigInt(p.weight);
  }
  if (totalWeight === 0n) {
    throw new SplitError('total weight must be greater than zero');
  }

  // base share (floor) + fractional remainder for each participant
  const computed = participants.map((p, index) => {
    const product = grossKobo * BigInt(p.weight);
    return {
      id: p.id,
      index,
      base: product / totalWeight, // integer division == floor for non-negatives
      remainder: product % totalWeight,
    };
  });

  const allocated = computed.reduce((sum, c) => sum + c.base, 0n);
  let leftover = grossKobo - allocated; // number of single-kobo units still to hand out

  // Hand the leftover kobo to the largest remainders first.
  // Deterministic tie-break: larger remainder wins; ties broken by id ascending.
  const order = [...computed].sort((a, b) => {
    if (a.remainder !== b.remainder) return a.remainder > b.remainder ? -1 : 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });

  const bonus = new Array<bigint>(participants.length).fill(0n);
  for (const c of order) {
    if (leftover <= 0n) break;
    bonus[c.index] = 1n;
    leftover -= 1n;
  }

  return computed.map((c) => ({
    id: c.id,
    amountKobo: c.base + bonus[c.index],
  }));
}

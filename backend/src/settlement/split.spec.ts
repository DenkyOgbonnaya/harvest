import { splitProportionally, SplitError, SplitInput } from './split';

const sum = (shares: { amountKobo: bigint }[]) =>
  shares.reduce((s, x) => s + x.amountKobo, 0n);

describe('splitProportionally', () => {
  it('splits evenly when weights are equal', () => {
    const shares = splitProportionally(30000n, [
      { id: 'a', weight: 1 },
      { id: 'b', weight: 1 },
      { id: 'c', weight: 1 },
    ]);
    expect(shares.map((s) => s.amountKobo)).toEqual([10000n, 10000n, 10000n]);
    expect(sum(shares)).toBe(30000n);
  });

  it('splits proportionally to weights', () => {
    // gross 100000 kobo across weights 50:30:20
    const shares = splitProportionally(100000n, [
      { id: 'a', weight: 50 },
      { id: 'b', weight: 30 },
      { id: 'c', weight: 20 },
    ]);
    expect(shares.map((s) => s.amountKobo)).toEqual([50000n, 30000n, 20000n]);
    expect(sum(shares)).toBe(100000n);
  });

  it('NEVER loses or creates a kobo on indivisible amounts (sum invariant)', () => {
    // 10 kobo across 3 equal weights -> 3,3,3 leaves 1 leftover kobo
    const shares = splitProportionally(10n, [
      { id: 'a', weight: 1 },
      { id: 'b', weight: 1 },
      { id: 'c', weight: 1 },
    ]);
    expect(sum(shares)).toBe(10n);
    // leftover kobo goes to the first by deterministic tie-break (equal remainders -> id asc)
    expect(shares.map((s) => s.amountKobo)).toEqual([4n, 3n, 3n]);
  });

  it('hands leftover kobo to the LARGEST remainders first', () => {
    // gross 100 across weights 1:1:1 with a 4th tiny weight to skew remainders
    const shares = splitProportionally(100n, [
      { id: 'a', weight: 3 },
      { id: 'b', weight: 3 },
      { id: 'c', weight: 1 },
    ]);
    // total weight 7: a=42.857->42 r6, b=42 r6, c=14.285->14 r2; allocated 98, leftover 2
    // largest remainders: a(6),b(6) get +1 -> 43,43,14
    expect(shares.map((s) => s.amountKobo)).toEqual([43n, 43n, 14n]);
    expect(sum(shares)).toBe(100n);
  });

  it('handles a single participant taking the whole amount', () => {
    const shares = splitProportionally(99999n, [{ id: 'solo', weight: 7 }]);
    expect(shares).toEqual([{ id: 'solo', amountKobo: 99999n }]);
  });

  it('supports a zero-weight participant (gets nothing)', () => {
    const shares = splitProportionally(1000n, [
      { id: 'a', weight: 10 },
      { id: 'z', weight: 0 },
    ]);
    expect(shares).toEqual([
      { id: 'a', amountKobo: 1000n },
      { id: 'z', amountKobo: 0n },
    ]);
    expect(sum(shares)).toBe(1000n);
  });

  it('handles a zero gross amount', () => {
    const shares = splitProportionally(0n, [
      { id: 'a', weight: 5 },
      { id: 'b', weight: 5 },
    ]);
    expect(sum(shares)).toBe(0n);
    expect(shares.map((s) => s.amountKobo)).toEqual([0n, 0n]);
  });

  it('preserves input order in the output', () => {
    const shares = splitProportionally(1000n, [
      { id: 'zzz', weight: 1 },
      { id: 'aaa', weight: 1 },
    ]);
    expect(shares.map((s) => s.id)).toEqual(['zzz', 'aaa']);
  });

  it('is exact across a large randomized fuzz set (sum invariant holds)', () => {
    for (let trial = 0; trial < 500; trial++) {
      const n = 1 + Math.floor(Math.random() * 25);
      const participants: SplitInput[] = Array.from({ length: n }, (_, i) => ({
        id: `f${i}`,
        weight: Math.floor(Math.random() * 1000),
      }));
      const total = participants.reduce((s, p) => s + p.weight, 0);
      if (total === 0) continue; // skip all-zero (invalid)
      const gross = BigInt(Math.floor(Math.random() * 100_000_000));
      const shares = splitProportionally(gross, participants);
      expect(sum(shares)).toBe(gross);
      // no negative shares
      expect(shares.every((s) => s.amountKobo >= 0n)).toBe(true);
    }
  });

  it('throws when total weight is zero', () => {
    expect(() =>
      splitProportionally(1000n, [
        { id: 'a', weight: 0 },
        { id: 'b', weight: 0 },
      ]),
    ).toThrow(SplitError);
  });

  it('throws on empty participants', () => {
    expect(() => splitProportionally(1000n, [])).toThrow(SplitError);
  });

  it('throws on negative gross', () => {
    expect(() => splitProportionally(-1n, [{ id: 'a', weight: 1 }])).toThrow(
      SplitError,
    );
  });
});

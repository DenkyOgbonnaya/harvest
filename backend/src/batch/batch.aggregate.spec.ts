import { Farmer, ProduceRecord } from '@prisma/client';
import { summarizeBatch } from './batch.aggregate';
import { splitProportionally } from '../settlement/split';

// Minimal record factory — only the fields summarizeBatch reads.
function rec(
  partial: Partial<ProduceRecord> & { farmerId: string; farmerName: string },
): ProduceRecord & { farmer: Farmer } {
  const { farmerName, ...rest } = partial;
  return {
    id: rest.id ?? Math.random().toString(36).slice(2),
    cooperativeId: 'coop',
    farmerId: partial.farmerId,
    crop: 'Maize',
    variety: null,
    grade: rest.grade ?? 'A',
    quantity: rest.quantity ?? 100, // x100 -> 1 unit
    unit: rest.unit ?? 'KG',
    warehouse: null,
    dateReceived: new Date(),
    notes: null,
    unitPriceKobo: rest.unitPriceKobo ?? 0n,
    estimatedValueKobo: rest.estimatedValueKobo ?? 0n,
    status: 'ASSIGNED',
    batchId: 'batch',
    createdAt: new Date(),
    farmer: { name: farmerName } as Farmer,
  } as ProduceRecord & { farmer: Farmer };
}

describe('summarizeBatch', () => {
  it('rolls up totals, distinct farmers, grade + value', () => {
    const records = [
      rec({ farmerId: 'f1', farmerName: 'Ada', quantity: 250, grade: 'A', estimatedValueKobo: 500000n }),
      rec({ farmerId: 'f1', farmerName: 'Ada', quantity: 150, grade: 'B', estimatedValueKobo: 200000n }),
      rec({ farmerId: 'f2', farmerName: 'Bode', quantity: 100, grade: 'C', estimatedValueKobo: 100000n }),
    ];
    const s = summarizeBatch(records);
    expect(s.totalRecords).toBe(3);
    expect(s.totalFarmers).toBe(2);
    expect(s.totalQuantity).toBeCloseTo(5); // (250+150+100)/100
    expect(s.unit).toBe('KG');
    expect(s.estimatedValueKobo).toBe(800000n);
    // farmer contributions sorted by value desc
    expect(s.farmerContributions[0].farmerId).toBe('f1');
    expect(s.farmerContributions[0].valueKobo).toBe(700000n);
    // grade distribution has A, B, C buckets
    expect(s.gradeDistribution.map((g) => g.grade)).toEqual(['A', 'B', 'C']);
  });

  it('computes a quantity-weighted average grade', () => {
    // mostly grade A by quantity -> average rounds to A
    const s = summarizeBatch([
      rec({ farmerId: 'f1', farmerName: 'A', quantity: 900, grade: 'A' }),
      rec({ farmerId: 'f2', farmerName: 'B', quantity: 100, grade: 'C' }),
    ]);
    expect(s.averageGrade).toBe('A');
  });

  it('returns nulls for an empty batch', () => {
    const s = summarizeBatch([]);
    expect(s.totalRecords).toBe(0);
    expect(s.averageGrade).toBeNull();
    expect(s.unit).toBeNull();
    expect(s.estimatedValueKobo).toBe(0n);
  });
});

describe('value-weighted batch settlement split', () => {
  it('distributes proceeds proportional to each farmer produce value, exactly', () => {
    // Two farmers: f1 contributed ₦7,000 of value, f2 ₦3,000 -> 70/30 split
    const records = [
      rec({ farmerId: 'f1', farmerName: 'A', estimatedValueKobo: 700000n }),
      rec({ farmerId: 'f2', farmerName: 'B', estimatedValueKobo: 300000n }),
    ];
    const weightByFarmer = new Map<string, bigint>();
    for (const r of records) {
      weightByFarmer.set(
        r.farmerId,
        (weightByFarmer.get(r.farmerId) ?? 0n) + r.estimatedValueKobo,
      );
    }
    const participants = [...weightByFarmer.entries()].map(([id, w]) => ({
      id,
      weight: Number(w),
    }));
    const distributable = 999999n; // odd amount to force remainder handling
    const shares = splitProportionally(distributable, participants);
    expect(shares.reduce((s, x) => s + x.amountKobo, 0n)).toBe(distributable);
    // 0.7*999999=699999.3 (rem 0.3), 0.3*999999=299999.7 (rem 0.7);
    // the single leftover kobo goes to f2's larger remainder.
    const f1 = shares.find((s) => s.id === 'f1')!;
    const f2 = shares.find((s) => s.id === 'f2')!;
    expect(f1.amountKobo).toBe(699999n);
    expect(f2.amountKobo).toBe(300000n);
  });
});

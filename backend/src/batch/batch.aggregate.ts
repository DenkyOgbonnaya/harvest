import { Farmer, ProduceGrade, ProduceRecord } from '@prisma/client';

const GRADE_VALUE: Record<ProduceGrade, number> = { A: 1, B: 2, C: 3 };
// index 1..3 -> letter (index 0 unused)
const VALUE_GRADE = ['A', 'A', 'B', 'C'] as const;

type RecordWithFarmer = ProduceRecord & { farmer: Farmer };

export interface GradeBucket {
  grade: ProduceGrade;
  records: number;
  quantity: number; // actual, in the batch unit
  valueKobo: bigint;
}

export interface FarmerContribution {
  farmerId: string;
  farmerName: string;
  records: number;
  quantity: number;
  valueKobo: bigint;
}

export interface BatchSummary {
  totalFarmers: number;
  totalRecords: number;
  totalQuantity: number; // actual (quantity/100 summed), in `unit`
  unit: string | null;
  averageGrade: ProduceGrade | null;
  estimatedValueKobo: bigint;
  gradeDistribution: GradeBucket[];
  farmerContributions: FarmerContribution[];
}

/** Compute the read-time rollups shown on the batch detail page. */
export function summarizeBatch(records: RecordWithFarmer[]): BatchSummary {
  const totalRecords = records.length;
  const unit = totalRecords > 0 ? records[0].unit : null;

  let quantityScaledTotal = 0;
  let estimatedValueKobo = 0n;
  let gradeWeightSum = 0; // Σ gradeValue * quantity
  const farmers = new Set<string>();

  const gradeMap = new Map<ProduceGrade, GradeBucket>();
  const farmerMap = new Map<string, FarmerContribution>();

  for (const r of records) {
    quantityScaledTotal += r.quantity;
    estimatedValueKobo += r.estimatedValueKobo;
    gradeWeightSum += GRADE_VALUE[r.grade] * r.quantity;
    farmers.add(r.farmerId);

    const g = gradeMap.get(r.grade) ?? {
      grade: r.grade,
      records: 0,
      quantity: 0,
      valueKobo: 0n,
    };
    g.records += 1;
    g.quantity += r.quantity / 100;
    g.valueKobo += r.estimatedValueKobo;
    gradeMap.set(r.grade, g);

    const f = farmerMap.get(r.farmerId) ?? {
      farmerId: r.farmerId,
      farmerName: r.farmer.name,
      records: 0,
      quantity: 0,
      valueKobo: 0n,
    };
    f.records += 1;
    f.quantity += r.quantity / 100;
    f.valueKobo += r.estimatedValueKobo;
    farmerMap.set(r.farmerId, f);
  }

  const averageGrade: ProduceGrade | null =
    quantityScaledTotal > 0
      ? VALUE_GRADE[
          Math.min(
            3,
            Math.max(1, Math.round(gradeWeightSum / quantityScaledTotal)),
          )
        ]
      : null;

  return {
    totalFarmers: farmers.size,
    totalRecords,
    totalQuantity: quantityScaledTotal / 100,
    unit,
    averageGrade,
    estimatedValueKobo,
    gradeDistribution: [...gradeMap.values()].sort((a, b) =>
      a.grade < b.grade ? -1 : 1,
    ),
    farmerContributions: [...farmerMap.values()].sort((a, b) =>
      Number(b.valueKobo - a.valueKobo),
    ),
  };
}

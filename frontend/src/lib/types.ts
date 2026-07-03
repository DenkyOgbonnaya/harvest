export interface Bank {
  code: string;
  name: string;
}

export interface Cooperative {
  id: string;
  name: string;
  poolAccountRef: string;
  poolVirtualAccountNumber: string | null;
  poolBankName: string | null;
  poolWalletId: string | null;
  createdAt: string;
  _count?: { farmers: number; settlements: number };
}

export interface Farmer {
  id: string;
  cooperativeId: string;
  name: string;
  phoneE164: string;
  payoutAccountNumber: string | null;
  payoutBankCode: string | null;
  createdAt: string;
}

export interface Contribution {
  id: string;
  harvestId: string;
  farmerId: string;
  weightUnits: number;
  farmer?: Farmer;
}

export type HarvestStatus = "OPEN" | "SETTLED";

export interface Harvest {
  id: string;
  cooperativeId: string;
  label: string | null;
  status: HarvestStatus;
  createdAt: string;
  contributions: Contribution[];
}

export interface CooperativeDetail extends Cooperative {
  farmers: Farmer[];
  harvests: Harvest[];
}

export type PayoutStatus =
  | "PENDING"
  | "REQUESTED"
  | "SUCCESS"
  | "REFUND"
  | "FAILED";
export type SmsStatus = "PENDING" | "SENT" | "FAILED";

export interface Payout {
  id: string;
  settlementId: string;
  farmerId: string;
  amountKobo: number;
  merchantTxRef: string;
  nombaTransferId: string | null;
  status: PayoutStatus;
  smsStatus: SmsStatus;
  failureReason: string | null;
  farmer?: Farmer;
}

export type SettlementStatus =
  | "PENDING"
  | "DISBURSING"
  | "COMPLETED"
  | "FAILED";

export interface LedgerEntry {
  id: string;
  type: "INFLOW" | "PAYOUT";
  farmerId: string | null;
  amountKobo: number;
  balanceAfterKobo: number;
  ref: string | null;
  createdAt: string;
}

export interface Settlement {
  id: string;
  cooperativeId: string;
  harvestId: string;
  webhookRequestId: string;
  grossKobo: number;
  status: SettlementStatus;
  createdAt: string;
  cooperative?: Cooperative;
  payouts: Payout[];
  ledgerEntries: LedgerEntry[];
  _count?: { payouts: number };
}

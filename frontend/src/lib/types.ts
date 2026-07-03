export interface Bank {
  code: string;
  name: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  createdAt: string;
}

export interface SignupInput {
  name: string;
  email: string;
  phone: string;
  password: string;
  cooperativeName: string;
  cacNumber?: string;
  state: string;
  lga: string;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
  cooperative?: Cooperative | null;
}

export interface Cooperative {
  id: string;
  name: string;
  cacNumber: string | null;
  state: string | null;
  lga: string | null;
  contactPerson: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  poolAccountRef: string;
  poolVirtualAccountNumber: string | null;
  poolBankName: string | null;
  poolWalletId: string | null;
  createdAt: string;
  _count?: { farmers: number; settlements: number };
}

export interface CreateCooperativeInput {
  name: string;
  cacNumber?: string;
  state: string;
  lga: string;
  contactPerson: string;
  contactPhone: string;
  contactEmail: string;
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

export interface ImportFarmerRow {
  name: string;
  phone: string;
  bank: string;
  accountNumber: string;
}

export interface ImportFarmersResult {
  createdCount: number;
  created: { name: string; accountNumber: string }[];
  errors: { row: number; name: string; reason: string }[];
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
  harvestId: string | null;
  batchId?: string | null;
  invoiceId?: string | null;
  webhookRequestId: string;
  grossKobo: number;
  status: SettlementStatus;
  createdAt: string;
  cooperative?: Cooperative;
  payouts: Payout[];
  ledgerEntries: LedgerEntry[];
  _count?: { payouts: number };
}

// ── Produce intake · batches · buyers · invoices ─────────────────────────────

export type ProduceGrade = "A" | "B" | "C";
export type ProduceUnit = "KG" | "BAGS" | "CRATES" | "TONS";
export type ProduceStatus = "AVAILABLE" | "ASSIGNED" | "SOLD";

export interface ProduceRecord {
  id: string;
  cooperativeId: string;
  farmerId: string;
  crop: string;
  variety: string | null;
  grade: ProduceGrade;
  quantity: number; // stored x100
  unit: ProduceUnit;
  warehouse: string | null;
  dateReceived: string;
  notes: string | null;
  unitPriceKobo: number;
  estimatedValueKobo: number;
  status: ProduceStatus;
  batchId: string | null;
  createdAt: string;
  farmer?: Farmer;
}

export interface CreateProduceInput {
  farmerId: string;
  crop: string;
  variety?: string;
  grade: ProduceGrade;
  quantity: number;
  unit: ProduceUnit;
  warehouse?: string;
  dateReceived?: string;
  notes?: string;
  unitPriceNaira?: number;
}

export interface MarketPrice {
  id: string;
  cooperativeId: string;
  crop: string;
  unit: ProduceUnit;
  unitPriceKobo: number;
  updatedAt: string;
}

export interface Buyer {
  id: string;
  cooperativeId: string;
  companyName: string;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  createdAt: string;
}

export interface CreateBuyerInput {
  companyName: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  address?: string;
}

export type BatchStatus =
  | "DRAFT"
  | "READY_FOR_SALE"
  | "INVOICE_GENERATED"
  | "AWAITING_PAYMENT"
  | "PAID"
  | "SETTLED"
  | "COMPLETED";

export interface GradeBucket {
  grade: ProduceGrade;
  records: number;
  quantity: number;
  valueKobo: number;
}

export interface FarmerContribution {
  farmerId: string;
  farmerName: string;
  records: number;
  quantity: number;
  valueKobo: number;
}

export interface BatchSummary {
  totalFarmers: number;
  totalRecords: number;
  totalQuantity: number;
  unit: string | null;
  averageGrade: ProduceGrade | null;
  estimatedValueKobo: number;
  gradeDistribution: GradeBucket[];
  farmerContributions: FarmerContribution[];
}

export interface BatchActivity {
  id: string;
  batchId: string;
  message: string;
  createdAt: string;
}

export interface Batch {
  id: string;
  cooperativeId: string;
  batchNumber: string;
  name: string;
  crop: string;
  buyerId: string | null;
  createdByUserId: string;
  status: BatchStatus;
  createdAt: string;
  buyer?: Buyer | null;
  invoice?: { id: string; invoiceNumber: string; status: InvoiceStatus } | null;
  summary: BatchSummary;
}

export interface BatchDetail extends Batch {
  produceRecords: ProduceRecord[];
  activities: BatchActivity[];
  settlement?: { id: string; status: SettlementStatus } | null;
}

export type InvoiceStatus =
  | "DRAFT"
  | "SENT"
  | "PAID"
  | "OVERDUE"
  | "CANCELLED";

export interface Invoice {
  id: string;
  cooperativeId: string;
  batchId: string;
  buyerId: string;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  unitPriceKobo: number;
  discountKobo: number;
  transportKobo: number;
  otherChargesKobo: number;
  subtotalKobo: number;
  grandTotalKobo: number;
  status: InvoiceStatus;
  paymentInstructions: string | null;
  vaAccountRef: string;
  vaAccountNumber: string | null;
  vaBankName: string | null;
  vaWalletId: string | null;
  createdAt: string;
  buyer?: Buyer;
  batch?: { id: string; batchNumber: string; name: string };
}

export interface InvoiceDetail extends Invoice {
  cooperative?: Cooperative;
  summary?: BatchSummary;
  settlement?: { id: string; status: SettlementStatus } | null;
}

export interface GenerateInvoiceInput {
  buyerId: string;
  unitPriceNaira: number;
  discountNaira?: number;
  transportNaira?: number;
  otherChargesNaira?: number;
  dueInDays?: number;
  paymentInstructions?: string;
}

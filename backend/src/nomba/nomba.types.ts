export interface NombaTokenData {
  businessId: string;
  access_token: string;
  refresh_token: string;
  expiresAt: string; // ISO-8601
}

export interface NombaEnvelope<T> {
  code: string;
  description: string;
  data: T;
}

export interface CreateVirtualAccountInput {
  accountRef: string; // 16-64 chars, unique
  accountName: string; // 8-64 chars
  bvn?: string;
  expiryDate?: string; // "YYYY-MM-DD HH:mm:ss"
  expectedAmount?: number;
}

export interface VirtualAccountData {
  createdAt: string;
  accountHolderId: string;
  accountRef: string;
  bvn?: string;
  accountName: string;
  bankName: string; // "Nombank MFB"
  bankAccountNumber: string; // assigned VA number
  bankAccountName: string;
  currency: string;
  expired: boolean;
  walletId?: string;
}

export interface BankTransferInput {
  amount: number; // major units (Naira)
  accountNumber: string; // 10 digits
  accountName: string;
  bankCode: string;
  merchantTxRef: string; // idempotency key
  senderName: string;
  narration: string;
}

export type NombaTransferStatus =
  | 'SUCCESS'
  | 'PENDING_BILLING'
  | 'REFUND'
  | 'FAILED'
  | string;

export interface BankTransferData {
  id: string;
  status: NombaTransferStatus;
  [key: string]: unknown;
}

export interface BankInfo {
  code: string;
  name: string;
}

export interface AccountLookupData {
  accountNumber: string;
  accountName: string;
}

/** Normalized terminal/pending status for a payout. */
export type PayoutOutcome = 'SUCCESS' | 'FAILED' | 'REFUND' | 'PENDING';

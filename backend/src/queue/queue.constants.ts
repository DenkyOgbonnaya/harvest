export const SETTLEMENT_QUEUE = 'settlement';
export const PAYOUT_QUEUE = 'payout';
export const SMS_QUEUE = 'sms';

export interface SettlementJob {
  webhookRequestId: string;
}

export interface PayoutJob {
  payoutId: string;
  // 'transfer' requests the payout; 'requery' polls its final status.
  mode?: 'transfer' | 'requery';
  attempt?: number;
}

export interface SmsJob {
  payoutId: string;
}

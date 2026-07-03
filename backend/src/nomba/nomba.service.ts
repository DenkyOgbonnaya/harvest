import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';
import axios, { AxiosInstance, AxiosError } from 'axios';
import { NombaConfig } from '../config/configuration';
import {
  AccountLookupData,
  BankInfo,
  BankTransferData,
  BankTransferInput,
  CreateVirtualAccountInput,
  NombaEnvelope,
  NombaTokenData,
  PayoutOutcome,
  VirtualAccountData,
} from './nomba.types';

const MOCK_BANKS: BankInfo[] = [
  { code: '058', name: 'Guaranty Trust Bank' },
  { code: '044', name: 'Access Bank' },
  { code: '090405', name: 'Moniepoint Microfinance Bank' },
  { code: '999992', name: 'OPay Digital Services' },
  { code: '50515', name: 'Kuda Microfinance Bank' },
];

/**
 * Thin client over the Nomba REST API.
 *
 * Handles OAuth2 client-credentials auth with token caching (tokens live 30 min;
 * we refresh ~5 min early) and exposes the three calls Harvest needs:
 * issue token, create virtual account, and bank transfer (payout).
 */
@Injectable()
export class NombaService {
  private readonly logger = new Logger(NombaService.name);
  private readonly http: AxiosInstance;
  private readonly cfg: NombaConfig;

  private accessToken: string | null = null;
  private tokenExpiresAt = 0; // epoch ms
  private inflightToken: Promise<string> | null = null;
  private banksCache: BankInfo[] | null = null;

  constructor(config: ConfigService) {
    this.cfg = config.get<NombaConfig>('nomba')!;
    this.http = axios.create({
      baseURL: this.cfg.baseUrl,
      timeout: 20000,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  private async getAccessToken(): Promise<string> {
    const now = Date.now();
    if (this.accessToken && now < this.tokenExpiresAt - 5 * 60_000) {
      return this.accessToken;
    }
    // collapse concurrent refreshes into a single request
    if (this.inflightToken) return this.inflightToken;

    this.inflightToken = this.issueToken().finally(() => {
      this.inflightToken = null;
    });
    return this.inflightToken;
  }

  private async issueToken(): Promise<string> {
    try {
      const res = await this.http.post<NombaEnvelope<NombaTokenData>>(
        '/v1/auth/token/issue',
        {
          grant_type: 'client_credentials',
          client_id: this.cfg.clientId,
          client_secret: this.cfg.clientSecret,
        },
        { headers: { accountId: this.cfg.accountId } },
      );
      const data = res.data.data;
      this.accessToken = data.access_token;
      this.tokenExpiresAt = new Date(data.expiresAt).getTime();
      this.logger.log('Obtained Nomba access token');
      return this.accessToken;
    } catch (err) {
      throw this.wrap(err, 'token/issue');
    }
  }

  private async authHeaders() {
    const token = await this.getAccessToken();
    return {
      Authorization: `Bearer ${token}`,
      accountId: this.cfg.accountId,
    };
  }

  /** True when real Nomba credentials are present. */
  isConfigured(): boolean {
    return !!(this.cfg.clientId && this.cfg.clientSecret && this.cfg.accountId);
  }

  /**
   * Provision a virtual account via Nomba, or — when credentials are not yet
   * configured — return a deterministic mock so the admin flow and demo work
   * offline. The mock account number is stable for a given accountRef.
   */
  async provisionVirtualAccount(
    input: CreateVirtualAccountInput,
  ): Promise<VirtualAccountData> {
    if (this.isConfigured()) {
      return this.createVirtualAccount(input);
    }
    const digits = (
      BigInt(
        '0x' + createHash('sha256').update(input.accountRef).digest('hex'),
      ) % 10_000_000_000n
    )
      .toString()
      .padStart(10, '0');
    this.logger.warn(
      `Nomba not configured — issuing MOCK virtual account ${digits} for ${input.accountRef}`,
    );
    return {
      createdAt: new Date().toISOString(),
      accountHolderId: `mock-${input.accountRef}`,
      accountRef: input.accountRef,
      accountName: input.accountName,
      bankName: 'Nombank MFB (mock)',
      bankAccountNumber: digits,
      bankAccountName: `Nomba/${input.accountName}`,
      currency: 'NGN',
      expired: false,
      walletId: `mock-wallet-${digits}`,
    };
  }

  async createVirtualAccount(
    input: CreateVirtualAccountInput,
  ): Promise<VirtualAccountData> {
    try {
      const res = await this.http.post<NombaEnvelope<VirtualAccountData>>(
        '/v1/accounts/virtual',
        input,
        { headers: await this.authHeaders() },
      );
      return res.data.data;
    } catch (err) {
      throw this.wrap(err, 'accounts/virtual');
    }
  }

  /**
   * Perform a payout, or — when credentials are not configured — return a
   * mock SUCCESS so the full settlement→payout→SMS flow is demoable offline.
   */
  async transfer(input: BankTransferInput): Promise<BankTransferData> {
    if (this.isConfigured()) {
      return this.bankTransfer(input);
    }
    this.logger.warn(
      `Nomba not configured — MOCK transfer ${input.merchantTxRef} -> SUCCESS`,
    );
    return { id: `mock-${input.merchantTxRef}`, status: 'SUCCESS' };
  }

  async bankTransfer(input: BankTransferInput): Promise<BankTransferData> {
    try {
      const res = await this.http.post<NombaEnvelope<BankTransferData>>(
        '/v2/transfers/bank',
        input,
        { headers: await this.authHeaders() },
      );
      return res.data.data;
    } catch (err) {
      throw this.wrap(err, 'transfers/bank');
    }
  }

  /**
   * Requery a transfer's final status by our merchantTxRef. Used to finalize
   * payouts that returned PENDING_BILLING when the transfer-result webhook is
   * not wired. Returns a normalized outcome; 'PENDING' when not yet terminal.
   */
  async getTransferStatus(merchantTxRef: string): Promise<PayoutOutcome> {
    if (!this.isConfigured()) return 'SUCCESS';
    try {
      const res = await this.http.get<NombaEnvelope<{ status?: string }>>(
        '/v1/transactions/accounts/single',
        {
          headers: await this.authHeaders(),
          params: { merchantTxRef },
        },
      );
      return this.normalizeStatus(res.data?.data?.status);
    } catch (err) {
      // A not-yet-visible transaction reads as pending, not a failure.
      if (err instanceof AxiosError && err.response?.status === 404) {
        return 'PENDING';
      }
      this.logger.warn(
        `Requery ${merchantTxRef} failed: ${String(err)} (treating as pending)`,
      );
      return 'PENDING';
    }
  }

  private normalizeStatus(status?: string): PayoutOutcome {
    switch ((status ?? '').toUpperCase()) {
      case 'SUCCESS':
        return 'SUCCESS';
      case 'REFUND':
      case 'REVERSED_BY_VENDOR':
        return 'REFUND';
      case 'CANCELLED':
      case 'PAYMENT_FAILED':
      case 'FAILED':
        return 'FAILED';
      default:
        return 'PENDING';
    }
  }

  /** Supported banks with their codes (cached). Mocked when unconfigured. */
  async listBanks(): Promise<BankInfo[]> {
    if (!this.isConfigured()) return MOCK_BANKS;
    if (this.banksCache) return this.banksCache;
    try {
      const res = await this.http.get<
        NombaEnvelope<BankInfo[] | { results: BankInfo[] }>
      >('/v1/transfers/banks', { headers: await this.authHeaders() });
      const data = res.data.data;
      const banks = Array.isArray(data) ? data : data.results;
      this.banksCache = banks;
      return banks;
    } catch (err) {
      throw this.wrap(err, 'transfers/banks');
    }
  }

  /**
   * Verify a destination account and return the resolved account name.
   * Best-effort: returns null on failure (never blocks onboarding).
   */
  async lookupAccount(
    accountNumber: string,
    bankCode: string,
  ): Promise<string | null> {
    if (!this.isConfigured()) return null;
    try {
      const res = await this.http.post<NombaEnvelope<AccountLookupData>>(
        '/v1/transfers/bank/lookup',
        { accountNumber, bankCode },
        { headers: await this.authHeaders() },
      );
      return res.data?.data?.accountName ?? null;
    } catch (err) {
      this.logger.warn(
        `Account lookup ${accountNumber}/${bankCode} failed: ${String(err)}`,
      );
      return null;
    }
  }

  private wrap(err: unknown, op: string): Error {
    if (err instanceof AxiosError) {
      const status = err.response?.status;
      const body = JSON.stringify(err.response?.data ?? err.message);
      this.logger.error(`Nomba ${op} failed (${status}): ${body}`);
      return new Error(`Nomba ${op} failed (${status}): ${body}`);
    }
    this.logger.error(`Nomba ${op} failed: ${String(err)}`);
    return err instanceof Error ? err : new Error(String(err));
  }
}

import { Prisma } from '@prisma/client';
import { WebhookService } from './webhook.service';
import { computeSignature, NombaWebhookPayload } from './nomba-signature';

const KEY = 'wh-test-key';

function makeService() {
  const created: unknown[] = [];
  const prisma = {
    webhookEvent: {
      create: jest.fn(async ({ data }: { data: unknown }) => {
        created.push(data);
        return data;
      }),
    },
  };
  const payouts = { finalizeByMerchantTxRef: jest.fn(async () => undefined) };
  const queue = { add: jest.fn(async () => undefined) };
  const config = { get: () => ({ signatureKey: KEY }) };
  const svc = new WebhookService(
    prisma as never,
    payouts as never,
    config as never,
    queue as never,
  );
  return { svc, prisma, payouts, queue };
}

function creditPayload(requestId = 'req-1'): NombaWebhookPayload {
  return {
    event_type: 'payment_success',
    requestId,
    data: {
      merchant: { userId: 'buyer', walletId: 'w1' },
      transaction: {
        transactionId: 'tx1',
        type: 'vact_transfer',
        time: '2026-07-01T00:00:00Z',
        responseCode: '00',
      },
    },
  };
}

const ts = '1719800000';
const sign = (p: NombaWebhookPayload) => computeSignature(p, ts, KEY);

describe('WebhookService', () => {
  it('records a valid credit event and enqueues settlement', async () => {
    const { svc, queue } = makeService();
    const p = creditPayload();
    const res = await svc.handleNomba(p, ts, sign(p));
    expect(res.status).toBe('settlement_enqueued');
    expect(queue.add).toHaveBeenCalledTimes(1);
    expect(queue.add).toHaveBeenCalledWith(
      'settlement',
      { webhookRequestId: 'req-1' },
      { jobId: 'req-1' },
    );
  });

  it('is idempotent: a duplicate requestId does not enqueue again', async () => {
    const { svc, prisma, queue } = makeService();
    prisma.webhookEvent.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    const p = creditPayload();
    const res = await svc.handleNomba(p, ts, sign(p));
    expect(res.status).toBe('duplicate');
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('rejects an invalid signature and never enqueues', async () => {
    const { svc, prisma, queue } = makeService();
    const p = creditPayload();
    const res = await svc.handleNomba(p, ts, 'deadbeef');
    expect(res.status).toBe('invalid_signature');
    // event is still recorded, marked IGNORED
    expect(prisma.webhookEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        signatureValid: false,
        status: 'IGNORED',
      }),
    });
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('acks without processing when requestId is missing', async () => {
    const { svc, prisma, queue } = makeService();
    const p = { ...creditPayload(), requestId: '' };
    const res = await svc.handleNomba(p, ts, 'x');
    expect(res.status).toBe('no_request_id');
    expect(prisma.webhookEvent.create).not.toHaveBeenCalled();
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('routes a transfer-result (hv_ ref present) to payout finalization', async () => {
    const { svc, payouts, queue } = makeService();
    const p: NombaWebhookPayload = {
      event_type: 'payout_success',
      requestId: 'req-xfer',
      data: {
        transaction: {
          transactionId: 'tx-9',
          type: 'transfer',
          time: '2026-07-01T00:00:00Z',
          responseCode: '00',
        },
        merchantTxRef: 'hv_abc123',
      },
    };
    const res = await svc.handleNomba(p, ts, sign(p));
    expect(res.status).toBe('transfer_success');
    expect(payouts.finalizeByMerchantTxRef).toHaveBeenCalledWith(
      'hv_abc123',
      'SUCCESS',
      'tx-9',
    );
    expect(queue.add).not.toHaveBeenCalled();
  });
});

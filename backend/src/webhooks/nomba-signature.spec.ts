import {
  buildSignedString,
  computeSignature,
  verifyNombaSignature,
  NombaWebhookPayload,
} from './nomba-signature';

const KEY = 'test-signature-key';

const payload: NombaWebhookPayload = {
  event_type: 'payment_success',
  requestId: 'req-123',
  data: {
    merchant: { userId: 'user-1', walletId: 'wallet-9' },
    transaction: {
      transactionId: 'tx-77',
      type: 'vact_transfer',
      time: '2026-07-01T10:00:00Z',
      responseCode: null,
    },
  },
};

const TIMESTAMP = '1719829200';

describe('nomba signature', () => {
  it('builds the 9-field colon-joined string with empty responseCode for null', () => {
    expect(buildSignedString(payload, TIMESTAMP)).toBe(
      'payment_success:req-123:user-1:wallet-9:tx-77:vact_transfer:2026-07-01T10:00:00Z::1719829200',
    );
  });

  it('treats the literal string "null" responseCode as empty', () => {
    const p = JSON.parse(JSON.stringify(payload)) as NombaWebhookPayload;
    p.data.transaction!.responseCode = 'null';
    expect(buildSignedString(p, TIMESTAMP).endsWith('::1719829200')).toBe(true);
  });

  it('verifies a correct signature', () => {
    const sig = computeSignature(payload, TIMESTAMP, KEY);
    expect(verifyNombaSignature(payload, TIMESTAMP, sig, KEY)).toBe(true);
  });

  it('rejects a tampered payload', () => {
    const sig = computeSignature(payload, TIMESTAMP, KEY);
    const tampered = JSON.parse(JSON.stringify(payload)) as NombaWebhookPayload;
    tampered.requestId = 'req-999';
    expect(verifyNombaSignature(tampered, TIMESTAMP, sig, KEY)).toBe(false);
  });

  it('rejects a wrong key', () => {
    const sig = computeSignature(payload, TIMESTAMP, 'other-key');
    expect(verifyNombaSignature(payload, TIMESTAMP, sig, KEY)).toBe(false);
  });

  it('rejects a missing signature', () => {
    expect(verifyNombaSignature(payload, TIMESTAMP, undefined, KEY)).toBe(
      false,
    );
  });

  it('rejects when the timestamp differs (replay of body with new ts)', () => {
    const sig = computeSignature(payload, TIMESTAMP, KEY);
    expect(verifyNombaSignature(payload, '9999999999', sig, KEY)).toBe(false);
  });
});

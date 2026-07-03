# 🌾 Harvest — the farmer-cooperative payout rail

Harvest is a **webhook-native settlement rail on Nomba virtual accounts** that auto-splits a
bulk buyer's single lump-sum payment to every farmer in a cooperative **the instant it
settles** — transferring each farmer their proportional share directly and sending an SMS
receipt that works on any feature phone with no smartphone or internet. It replaces the slow,
opaque, skim-prone manual payouts of rural middlemen with **instant, transparent, proportional
settlement** the farmer can verify the moment money lands.

## Why it matters

Smallholder farmers sell produce collectively, but the buyer pays a single lump sum to one
aggregator who distributes it by hand — causing delays, zero transparency, and routine
skimming. Harvest moves the distribution logic onto an **event-driven settlement rail**, so the
money fans out automatically before any middleman can touch it.

## How it works

```
Buyer pays the cooperative's Nomba pool account once
        │  (credit settles)
        ▼
Nomba ──signed webhook──▶ POST /webhooks/nomba
        1. verify HMAC-SHA256 signature (Nomba's 9-field scheme)
        2. dedupe on requestId (UNIQUE)  ← idempotency: never double-pay
        3. ack 2XX fast, enqueue work (BullMQ)
        ▼
  Settlement worker: match pool → snapshot the harvest batch →
  proportional split (largest-remainder, kobo-exact) → ledger + payout rows
        ▼
  Payout worker: bank transfer per farmer to their own bank/OPay/Moniepoint
  account (merchantTxRef = idempotency key); PENDING_BILLING is finalized by
  requery (or the transfer-result webhook when wired)
        ▼
  Transfer confirmed → append-only ledger entry → SMS receipt (Africa's Talking)
```

Two independent idempotency layers guarantee correctness under retries and duplicates:
`WebhookEvent.requestId` (an event settles at most once) and `Payout.merchantTxRef` (a farmer's
transfer executes at most once). All money is integer **kobo** (BigInt) end-to-end — never
floats — and the split uses the **largest-remainder method** so the shares always sum *exactly*
to the amount received.

## Stack

- **Backend:** NestJS · Prisma · PostgreSQL · BullMQ + Redis · Nomba API · Africa's Talking SMS
- **Frontend:** Next.js (App Router) · Tailwind · TanStack Query (live polling)
- **Infra:** Docker Compose (Postgres + Redis) · ngrok (dev webhooks) · Render (demo deploy)

## Quick start

```bash
# 1. Infra
docker compose up -d                     # Postgres :5433, Redis :6380

# 2. Backend
cd backend
cp .env.example .env                     # paste Nomba + Africa's Talking creds (optional*)
pnpm install
pnpm prisma migrate dev                  # create schema
pnpm run start:dev                       # http://localhost:3001

# 3. Frontend
cd ../frontend
pnpm install
pnpm run dev                             # http://localhost:3000

# 4. Prove the rail end-to-end (offline, no creds needed*)
BASE=http://localhost:3001 AMOUNT=100000 ./scripts/demo.sh
```

\* **Offline mode:** when Nomba credentials are absent, virtual accounts and transfers are
mocked deterministically and SMS is logged (`SMS_MOCK=true`), so the entire flow is demoable
without live credentials. Paste real sandbox creds into `backend/.env` to switch to the live
Nomba + Africa's Talking APIs — no code changes.

**Verified live against the Nomba sandbox:** auth, virtual-account creation, bank transfers,
account lookup, and transfer requery. Payouts go to each farmer's own bank/OPay/Moniepoint
account; a real transfer returns `PENDING_BILLING` and is finalized by requery (typically a few
seconds) — no inbound webhook required for the payout leg. The inbound buyer credit is fired via
`POST /dev/simulate-webhook` (which signs with `NOMBA_SIGNATURE_KEY` and runs the exact
verification path); point the Nomba dashboard webhook at `/webhooks/nomba` to go fully live.

## Receiving live Nomba webhooks in dev

```bash
ngrok http 3001
# Set the Nomba dashboard webhook URL to  https://<id>.ngrok.app/webhooks/nomba
# and copy the dashboard Signature Key into NOMBA_SIGNATURE_KEY
```

## Configuration (`backend/.env`)

| Var | Purpose |
|-----|---------|
| `NOMBA_BASE_URL` | `https://sandbox.nomba.com` or `https://api.nomba.com` |
| `NOMBA_CLIENT_ID` / `NOMBA_CLIENT_SECRET` / `NOMBA_ACCOUNT_ID` | API credentials |
| `NOMBA_SIGNATURE_KEY` | dashboard key used to verify webhook signatures (the demo simulator signs with this too) |
| `AT_USERNAME` / `AT_API_KEY` / `AT_SENDER_ID` | Africa's Talking SMS |
| `SMS_MOCK` | `true` logs receipts instead of sending real SMS |
| `ENABLE_DEV_ROUTES` | enables `/dev/simulate-webhook` for demos/tests |

## API surface

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/banks` | supported banks + codes (for the onboarding dropdown) |
| POST | `/cooperatives` | register cooperative (+ pool virtual account) |
| POST | `/cooperatives/:id/farmers` | onboard farmer (name, phone, `accountNumber`, `bankCode`) |
| POST | `/cooperatives/:id/harvests` | open a harvest batch |
| POST | `/harvests/:id/contributions` | log a farmer's produce weight |
| POST | `/webhooks/nomba` | **the rail** — verified, idempotent settlement sink |
| GET | `/cooperatives/:id/settlements` | list settlements (dashboard polls this) |
| GET | `/settlements/:id` | settlement detail: payouts, SMS, audit ledger |
| POST | `/dev/simulate-webhook` | fire a correctly-signed `payment_success` (dev only) |

## Tests

```bash
cd backend && pnpm test        # split invariants, signature verify, webhook idempotency
```

## Project layout

```
backend/   NestJS rail: nomba/ webhooks/ settlement/ cooperative/ sms/ queue/ prisma/
frontend/  Next.js admin dashboard
scripts/   demo.sh — full end-to-end run
docker-compose.yml
```

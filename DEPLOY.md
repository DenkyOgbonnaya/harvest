# Deploying Harvest

The backend is a single web service that runs the API **and** the BullMQ workers in one
process. It needs a **PostgreSQL** and a **Redis**. The frontend is optional to deploy (you can
run it locally against the deployed API, or host it separately).

Everything is containerized (`backend/Dockerfile`) and migrations run automatically on boot
(`prisma migrate deploy`), so a deploy is: push to GitHub → point the platform at the repo → set
env vars.

---

## 0. Prerequisites (both platforms deploy from GitHub)

```bash
# from the repo root — one time
git add -A && git commit -m "Harvest MVP"
# create an empty repo on github.com, then:
git branch -M main
git remote add origin https://github.com/<you>/harvest.git
git push -u origin main
```

`.env` files are gitignored — your secrets are NOT pushed. You set them in the platform UI.

---

## Environment variables (backend)

| Var | Value |
|-----|-------|
| `DATABASE_URL` | from the managed Postgres (auto-referenced) |
| `REDIS_URL` | from the managed Redis (auto-referenced) — carries auth/TLS |
| `NODE_ENV` | `production` |
| `JWT_SECRET` | **REQUIRED in prod** — a long random string. The app refuses to boot in production if unset or using the dev default. (Render's blueprint auto-generates it.) |
| `JWT_EXPIRES` | token lifetime, e.g. `7d` |
| `CORS_ORIGIN` | optional — comma-separated allowed origins (e.g. your frontend URL). Unset = allow any |
| `NOMBA_BASE_URL` | `https://sandbox.nomba.com` (or `https://api.nomba.com`) |
| `NOMBA_CLIENT_ID` / `NOMBA_CLIENT_SECRET` / `NOMBA_ACCOUNT_ID` | your Nomba creds |
| `NOMBA_SIGNATURE_KEY` | **the Signature Key from the Nomba dashboard webhook** (not the dev value). If unset, real webhooks are received but rejected as `invalid_signature` and never settle |
| `AT_USERNAME` / `AT_API_KEY` / `AT_SENDER_ID` | Africa's Talking (or leave and set `SMS_MOCK=true`) |
| `SMS_MOCK` | `true` to log receipts (safe default), `false` to send real SMS (needs valid live AT creds + approved sender ID) |
| `ENABLE_DEV_ROUTES` | `true` keeps the **unauthenticated** `/dev/simulate-webhook` for demos — **safe only on Nomba sandbox** (payouts mocked). Set `false` for live Nomba |

`PORT` is injected by the platform — the app already reads it. Don't hardcode it.

**Frontend:** `NEXT_PUBLIC_API_URL` = the backend URL. It is inlined at **build** time — set it
before the frontend builds; changing it later requires a **redeploy** (a restart won't pick it up).
If it's missing during a production build, the build fails loudly (by design).

---

## Option A — Render (blueprint included)

`render.yaml` provisions the backend (Docker), Postgres, Redis, and frontend in one go.

1. Render → **New → Blueprint** → connect your GitHub repo. It reads `render.yaml`.
2. Fill in the secret env vars marked `sync: false` (the Nomba + Africa's Talking values).
3. Deploy. Your webhook URL is:
   `https://harvest-backend.onrender.com/webhooks/nomba`
4. Set the frontend's `NEXT_PUBLIC_API_URL` to the backend URL (the blueprint wires this).

**Cold-start caveat:** Render's free web tier sleeps after ~15 min idle; the first webhook after
idle waits ~30–60s while it wakes. Nomba retries with backoff (120s × 5), so it recovers — but
for Demo Day use a paid instance (or ping `/health` on a schedule to keep it warm). Free Postgres
expires after 90 days.

---

## Option B — Railway (no cold starts — better for a live webhook receiver)

1. **New Project → Deploy from GitHub repo** → pick the repo.
2. In the service settings set **Root Directory = `backend`** (it auto-detects the Dockerfile).
3. **+ New → Database → Add PostgreSQL**, then **+ New → Database → Add Redis**.
4. In the backend service **Variables**, reference them and add the rest:
   - `DATABASE_URL = ${{Postgres.DATABASE_URL}}`
   - `REDIS_URL = ${{Redis.REDIS_URL}}`
   - `NODE_ENV=production`, plus all the Nomba/AT vars above.
5. **Settings → Networking → Generate Domain.** Your webhook URL is:
   `https://<your-app>.up.railway.app/webhooks/nomba`
6. (Optional frontend) add a second service, **Root Directory = `frontend`**. It ships a
   `frontend/Dockerfile`, so Railway builds it with Docker — no Nixpacks/`corepack` issues. Set the
   `NEXT_PUBLIC_API_URL` variable to the backend domain **before the build** (Railway passes it as a
   Docker build arg; it's inlined into the bundle). Changing it later needs a **redeploy**.

Railway stays warm (usage-based billing, ~$5 free credit) — no cold-start delay on webhooks.

> **If you saw `corepack: not found` on Railway:** that came from a Nixpacks build command calling
> `corepack`. The frontend now has its own `Dockerfile` — make sure the service's **Root Directory is
> `frontend`** (Railway then uses the Dockerfile and ignores any Nixpacks build command). Clear any
> custom `corepack …` build command.

---

## After deploying — go fully live on Nomba

1. In the Nomba dashboard, add the webhook URL (`.../webhooks/nomba`) and copy its **Signature
   Key** into `NOMBA_SIGNATURE_KEY`, then redeploy/restart. Until this matches, real webhooks are
   received but rejected as `invalid_signature`.
2. Send a real payment to a cooperative's pool virtual account and watch it fan out.
3. Inspect the raw delivery in the platform logs — the first real payload confirms our parser
   matches (amount + pool-account matching are defensive, but worth eyeballing once).

## Sanity checks

- `GET https://<backend>/health` → `{"status":"ok"}` (the only unauthenticated check)
- Sign up on the dashboard → proves `NEXT_PUBLIC_API_URL` reaches the backend and JWT auth works
- `docker build -t harvest ./backend` builds locally (same image the platform runs)

## Notes / gotchas

- **One service runs API + workers.** No separate worker service needed at this scale.
- **Migrations** run on container start; the DB must be reachable then (it is, once provisioned).
- **Prisma engine** is fine because we deploy via Docker (Debian). If you ever switch to a native
  Node build, add `binaryTargets` to `schema.prisma` for the platform.
- **Redis auth** is handled via `REDIS_URL` (supports `redis://` and TLS `rediss://`).

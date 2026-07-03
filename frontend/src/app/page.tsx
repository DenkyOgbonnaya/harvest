import Link from "next/link";

const GREEN = "#2f7d43";

export default function Landing() {
  return (
    <div className="relative overflow-hidden">
      <Nav />
      <Hero />
      <TrustStrip />
      <HowItWorks />
      <Features />
      <CtaBand />
      <Footer />
    </div>
  );
}

/* ---------------- Nav ---------------- */
function Nav() {
  return (
    <header className="sticky top-0 z-50 border-b border-black/5 bg-[#f2f7f2]/80 backdrop-blur-md">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link href="/" className="flex items-center gap-2">
          <span className="text-xl">🌾</span>
          <span className="text-lg font-bold tracking-tight text-[#14241a]">
            Harvest
          </span>
        </Link>
        <div className="hidden items-center gap-8 text-sm font-medium text-black/60 md:flex">
          <a href="#how" className="hover:text-black">
            How it works
          </a>
          <a href="#features" className="hover:text-black">
            Features
          </a>
          <a href="#security" className="hover:text-black">
            Security
          </a>
        </div>
        <Link
          href="/dashboard"
          className="rounded-lg px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
          style={{ backgroundColor: GREEN }}
        >
          Open Dashboard
        </Link>
      </nav>
    </header>
  );
}

/* ---------------- Hero ---------------- */
function Hero() {
  const chips = [
    "Signed & verified",
    "Idempotent",
    "Kobo-exact split",
    "SMS receipts",
  ];
  return (
    <section className="relative flex min-h-[calc(100svh-4.25rem)] items-center">
      {/* mint gradient wash + soft field glow at the bottom */}
      <div
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(1100px 520px at 15% -10%, #dcefdc 0%, transparent 60%), linear-gradient(180deg, #f2f7f2 0%, #ffffff 72%)",
        }}
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-40"
        style={{
          background:
            "linear-gradient(180deg, transparent 0%, rgba(47,125,67,0.09) 100%)",
        }}
      />

      <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-6 py-10 lg:grid-cols-[1.35fr_1fr]">
        {/* copy */}
        <div className="animate-rise">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/70 px-3 py-1 text-sm font-medium text-black/60 backdrop-blur">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: GREEN }}
            />
            Webhook-native payout rail · built on Nomba
          </div>

          <h1 className="text-[clamp(2.6rem,5.2vw,4.1rem)] font-bold leading-[1.05] tracking-tight text-[#14241a]">
            Every Harvest Deserves a{" "}
            <span className="font-serif italic" style={{ color: GREEN }}>
              Fair Payday.
            </span>
          </h1>

          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-black/60">
            Harvest replaces slow, manual cooperative settlements with instant,
            automated payouts. One payment from the buyer becomes verified
            payments to every farmer—direct to their bank accounts, with SMS
            confirmations and complete transparency.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/dashboard"
              className="rounded-xl px-6 py-3.5 text-sm font-semibold text-white shadow-md transition hover:opacity-90"
              style={{ backgroundColor: GREEN }}
            >
              Open Dashboard
            </Link>
            <a
              href="#how"
              className="rounded-xl border border-black/15 bg-white px-6 py-3.5 text-sm font-semibold text-[#14241a] transition hover:bg-black/[0.03]"
            >
              See how it works
            </a>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-2">
            {chips.map((c) => (
              <span
                key={c}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/8 bg-white px-3 py-1 text-xs font-medium text-black/60"
              >
                <span style={{ color: GREEN }}>✓</span>
                {c}
              </span>
            ))}
          </div>

          <div className="mt-5 flex items-center gap-2.5 text-sm text-black/50">
            <Stars />
            <span>Trusted primitives — Nomba Virtual Accounts, Transfers &amp; Webhooks</span>
          </div>
        </div>

        {/* visual */}
        <HeroVisual />
      </div>
    </section>
  );
}

function Stars() {
  return (
    <span className="flex items-center gap-0.5" style={{ color: GREEN }}>
      {Array.from({ length: 5 }).map((_, i) => (
        <svg key={i} viewBox="0 0 20 20" className="h-4 w-4 fill-current">
          <path d="M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 15l-5.2 2.6 1-5.8L1.5 7.7l5.9-.9z" />
        </svg>
      ))}
    </span>
  );
}

/* ---------------- Hero visual: live settlement + SMS receipt ---------------- */
function HeroVisual() {
  const farmers = [
    { name: "Amina Bello", initials: "AB", kg: "5,000 kg", amount: "₦50,000" },
    { name: "Chidi Okoro", initials: "CO", kg: "3,000 kg", amount: "₦30,000" },
    { name: "Funke Adeyemi", initials: "FA", kg: "2,000 kg", amount: "₦20,000" },
  ];
  return (
    <div className="relative animate-rise [animation-delay:120ms]">
      {/* glow */}
      <div
        className="absolute -inset-6 -z-10 rounded-[2rem] blur-2xl"
        style={{ background: "rgba(47,125,67,0.16)" }}
      />

      {/* settlement card */}
      <div className="rounded-2xl border border-black/8 bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-[#14241a]">
            Live settlement
          </span>
          <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600" />
            </span>
            LIVE
          </span>
        </div>

        {/* buyer payment */}
        <div className="mt-3 flex items-end justify-between rounded-xl bg-[#f2f7f2] px-4 py-2.5">
          <div>
            <p className="text-xs text-black/50">Bulk buyer paid the pool</p>
            <p className="text-2xl font-bold tracking-tight text-[#14241a]">
              ₦100,000
            </p>
          </div>
          <span className="mb-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-black/50">
            3 farmers
          </span>
        </div>

        <div className="my-2 flex items-center justify-center text-black/25">
          <svg viewBox="0 0 24 24" className="h-4 w-4">
            <path
              d="M12 4v14m0 0l6-6m-6 6l-6-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* fan-out */}
        <div className="space-y-1.5">
          {farmers.map((f) => (
            <div
              key={f.name}
              className="flex items-center gap-3 rounded-xl border border-black/5 px-3 py-2"
            >
              <span
                className="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-semibold text-white"
                style={{ backgroundColor: GREEN }}
              >
                {f.initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[#14241a]">
                  {f.name}
                </p>
                <p className="text-xs text-black/45">{f.kg} logged</p>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold text-[#14241a]">
                  {f.amount}
                </p>
                <p className="flex items-center justify-end gap-1 text-[11px] font-medium text-emerald-700">
                  Paid · SMS ✓
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-black/5 pt-2.5 text-xs">
          <span className="text-black/50">Reconciled to the kobo</span>
          <span className="font-semibold text-emerald-700">₦0 residual ✓</span>
        </div>
      </div>

      {/* floating SMS receipt */}
      <div className="animate-float absolute -bottom-7 -left-5 w-56 rounded-2xl border border-black/8 bg-white p-4 shadow-2xl sm:-left-8">
        <div className="flex items-center gap-2">
          <span
            className="flex h-7 w-7 items-center justify-center rounded-lg text-white"
            style={{ backgroundColor: GREEN }}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current">
              <path d="M2 4h20v13H6l-4 4z" />
            </svg>
          </span>
          <div className="leading-tight">
            <p className="text-xs font-semibold text-[#14241a]">SMS receipt</p>
            <p className="text-[10px] text-black/40">to +234 · just now</p>
          </div>
        </div>
        <p className="mt-3 text-[13px] leading-snug text-black/70">
          Harvest: You received{" "}
          <span className="font-semibold text-[#14241a]">₦50,000.00</span> for
          your produce. Cash out at any POS agent.
        </p>
      </div>
    </div>
  );
}

/* ---------------- Trust strip ---------------- */
function TrustStrip() {
  const stats = [
    { k: "Seconds", v: "buyer payment → farmer payout" },
    { k: "0 kobo", v: "lost or created in any split" },
    { k: "Any phone", v: "SMS receipt, no internet needed" },
    { k: "Never twice", v: "idempotent, duplicate-proof" },
  ];
  return (
    <section className="border-y border-black/5 bg-white">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-px overflow-hidden px-6 md:grid-cols-4">
        {stats.map((s) => (
          <div key={s.k} className="px-2 py-8 text-center">
            <p
              className="text-2xl font-bold tracking-tight"
              style={{ color: GREEN }}
            >
              {s.k}
            </p>
            <p className="mt-1 text-xs text-black/50">{s.v}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------------- How it works ---------------- */
function HowItWorks() {
  const steps = [
    {
      n: "01",
      t: "Log the harvest",
      d: "The aggregator registers the cooperative and logs each farmer's produce contribution.",
    },
    {
      n: "02",
      t: "Buyer pays once",
      d: "The bulk buyer sends a single lump sum to the cooperative's Nomba pool account.",
    },
    {
      n: "03",
      t: "The rail fires",
      d: "A signed, idempotent webhook triggers the split the instant the credit settles.",
    },
    {
      n: "04",
      t: "Farmers get paid",
      d: "Each proportional share is transferred directly, and every farmer gets an SMS receipt.",
    },
  ];
  return (
    <section id="how" className="mx-auto max-w-6xl px-6 py-24">
      <SectionHeading
        eyebrow="How it works"
        title="One payment in. Fair shares out — instantly."
      />
      <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {steps.map((s) => (
          <div
            key={s.n}
            className="relative rounded-2xl border border-black/8 bg-white p-6 shadow-sm"
          >
            <span
              className="font-serif text-4xl italic"
              style={{ color: GREEN }}
            >
              {s.n}
            </span>
            <h3 className="mt-3 text-lg font-semibold text-[#14241a]">{s.t}</h3>
            <p className="mt-2 text-sm leading-relaxed text-black/55">{s.d}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------------- Features ---------------- */
function Features() {
  const features = [
    {
      icon: "⚡",
      t: "Instant settlement",
      d: "Distribution logic runs on an event-driven rail — money fans out before any middleman can touch it.",
    },
    {
      icon: "🔒",
      t: "Verified & idempotent",
      d: "Every webhook signature is checked and keyed on its event ID. A retried or duplicated event can never double-pay.",
    },
    {
      icon: "⚖️",
      t: "Proportional & exact",
      d: "Shares are computed in integer kobo with largest-remainder rounding, so they always sum to the exact amount received.",
    },
    {
      icon: "📩",
      t: "SMS receipts",
      d: "Each farmer gets a plain-text receipt of their exact amount — works on any feature phone with no internet.",
    },
    {
      icon: "🧾",
      t: "Audit ledger",
      d: "Every inflow and payout is written to an append-only ledger that reconciles the pool to zero residual.",
    },
    {
      icon: "🏦",
      t: "Direct to their bank",
      d: "Payouts land in each farmer's own bank, OPay or Moniepoint account — cash out at the nearest POS agent.",
    },
  ];
  return (
    <section id="features" className="bg-[#f2f7f2]">
      <div id="security" className="mx-auto max-w-6xl px-6 py-24">
        <SectionHeading
          eyebrow="Why Harvest"
          title="Built like a payment rail, not a spreadsheet."
        />
        <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div
              key={f.t}
              className="rounded-2xl border border-black/8 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
            >
              <div
                className="flex h-11 w-11 items-center justify-center rounded-xl text-xl"
                style={{ backgroundColor: "rgba(47,125,67,0.12)" }}
              >
                {f.icon}
              </div>
              <h3 className="mt-4 text-lg font-semibold text-[#14241a]">
                {f.t}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-black/55">{f.d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function SectionHeading({
  eyebrow,
  title,
}: {
  eyebrow: string;
  title: string;
}) {
  return (
    <div className="max-w-2xl">
      <div className="mb-3 flex items-center gap-2 text-sm font-medium text-black/55">
        <span
          className="inline-block h-3 w-3 rounded-[3px]"
          style={{ backgroundColor: GREEN }}
        />
        {eyebrow}
      </div>
      <h2 className="text-[clamp(1.9rem,4vw,2.75rem)] font-bold leading-tight tracking-tight text-[#14241a]">
        {title}
      </h2>
    </div>
  );
}

/* ---------------- CTA band ---------------- */
function CtaBand() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-24">
      <div
        className="relative overflow-hidden rounded-3xl px-8 py-16 text-center shadow-xl sm:px-16"
        style={{
          background: `linear-gradient(135deg, ${GREEN} 0%, #1f5b30 100%)`,
        }}
      >
        <div
          className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full opacity-20"
          style={{ background: "radial-gradient(circle, #ffffff 0%, transparent 70%)" }}
        />
        <h2 className="mx-auto max-w-2xl text-[clamp(1.8rem,4vw,2.75rem)] font-bold leading-tight tracking-tight text-white">
          Give every farmer their fair share — the moment it settles.
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-white/75">
          Register a cooperative, onboard farmers, and watch a single buyer
          payment fan out live.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/dashboard"
            className="rounded-xl bg-white px-6 py-3 text-sm font-semibold shadow-md transition hover:opacity-90"
            style={{ color: GREEN }}
          >
            Open the Dashboard
          </Link>
          <a
            href="#how"
            className="rounded-xl border border-white/30 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            How it works
          </a>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Footer ---------------- */
function Footer() {
  return (
    <footer className="border-t border-black/5 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 py-10 sm:flex-row">
        <div className="flex items-center gap-2">
          <span className="text-lg">🌾</span>
          <span className="font-bold tracking-tight text-[#14241a]">
            Harvest
          </span>
          <span className="text-sm text-black/40">
            — the farmer-cooperative payout rail
          </span>
        </div>
        <p className="text-xs text-black/40">
          Built on Nomba · Instant, transparent, proportional settlement
        </p>
      </div>
    </footer>
  );
}

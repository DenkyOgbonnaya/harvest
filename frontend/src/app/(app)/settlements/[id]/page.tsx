"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Badge, Card, CardHeader, StatusBadge } from "@/components/ui";
import { formatNaira } from "@/lib/format";

export default function SettlementPage() {
  const { id } = useParams<{ id: string }>();

  const settlement = useQuery({
    queryKey: ["settlement", id],
    queryFn: () => api.getSettlement(id),
    // Poll while disbursing so the fan-out animates in live.
    refetchInterval: (q) =>
      q.state.data && ["COMPLETED", "FAILED"].includes(q.state.data.status)
        ? false
        : 1500,
  });

  if (settlement.isLoading) return <p className="text-black/50">Loading…</p>;
  if (settlement.isError)
    return <p className="text-red-600">{(settlement.error as Error).message}</p>;

  const s = settlement.data!;
  const paidKobo = s.payouts
    .filter((p) => p.status === "SUCCESS")
    .reduce((sum, p) => sum + p.amountKobo, 0);
  const payoutSum = s.payouts.reduce((sum, p) => sum + p.amountKobo, 0);
  const reconciles = payoutSum === s.grossKobo;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/cooperatives/${s.cooperativeId}`}
          className="text-sm text-emerald-700 hover:underline"
        >
          ← Back to cooperative
        </Link>
        <div className="mt-2 flex items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">
            {formatNaira(s.grossKobo)}
          </h1>
          <StatusBadge status={s.status} />
        </div>
        <p className="mt-1 break-all font-mono text-xs text-black/45">
          webhook {s.webhookRequestId}
        </p>
      </div>

      {/* Summary tiles */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Tile label="Buyer paid" value={formatNaira(s.grossKobo)} />
        <Tile
          label="Disbursed to farmers"
          value={formatNaira(paidKobo)}
          sub={`${s.payouts.filter((p) => p.status === "SUCCESS").length}/${
            s.payouts.length
          } transfers`}
        />
        <Tile
          label="Split reconciles"
          value={reconciles ? "Exact ✓" : "Mismatch"}
          tone={reconciles ? "green" : "red"}
        />
      </div>

      {/* Fan-out table */}
      <Card>
        <CardHeader
          title="Farmer payouts"
          subtitle="Each share is proportional to logged produce"
        />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-black/8 text-left text-xs uppercase tracking-wide text-black/45">
                <th className="px-5 py-2.5 font-medium">Farmer</th>
                <th className="px-5 py-2.5 font-medium">Phone</th>
                <th className="px-5 py-2.5 text-right font-medium">Share</th>
                <th className="px-5 py-2.5 font-medium">Transfer</th>
                <th className="px-5 py-2.5 font-medium">SMS</th>
              </tr>
            </thead>
            <tbody>
              {s.payouts.map((p) => (
                <tr key={p.id} className="border-b border-black/5">
                  <td className="px-5 py-3 font-medium">
                    {p.farmer?.name ?? p.farmerId}
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-black/55">
                    {p.farmer?.phoneE164 ?? "—"}
                  </td>
                  <td className="px-5 py-3 text-right font-medium">
                    {formatNaira(p.amountKobo)}
                  </td>
                  <td className="px-5 py-3">
                    <StatusBadge status={p.status} />
                  </td>
                  <td className="px-5 py-3">
                    <StatusBadge status={p.smsStatus} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Ledger */}
      <Card>
        <CardHeader
          title="Audit ledger"
          subtitle="Every inflow and payout, balancing to zero residual"
        />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-black/8 text-left text-xs uppercase tracking-wide text-black/45">
                <th className="px-5 py-2.5 font-medium">Type</th>
                <th className="px-5 py-2.5 text-right font-medium">Amount</th>
                <th className="px-5 py-2.5 text-right font-medium">
                  Pool balance
                </th>
                <th className="px-5 py-2.5 font-medium">Ref</th>
              </tr>
            </thead>
            <tbody>
              {s.ledgerEntries.map((e) => (
                <tr key={e.id} className="border-b border-black/5">
                  <td className="px-5 py-3">
                    <Badge tone={e.type === "INFLOW" ? "blue" : "gray"}>
                      {e.type}
                    </Badge>
                  </td>
                  <td
                    className={`px-5 py-3 text-right font-mono ${
                      e.amountKobo < 0 ? "text-red-600" : "text-emerald-700"
                    }`}
                  >
                    {formatNaira(e.amountKobo)}
                  </td>
                  <td className="px-5 py-3 text-right font-mono">
                    {formatNaira(e.balanceAfterKobo)}
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-black/45">
                    {e.ref ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function Tile({
  label,
  value,
  sub,
  tone = "gray",
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "gray" | "green" | "red";
}) {
  const valueTone =
    tone === "green"
      ? "text-emerald-700"
      : tone === "red"
        ? "text-red-600"
        : "text-foreground";
  return (
    <Card className="px-5 py-4">
      <p className="text-xs uppercase tracking-wide text-black/45">{label}</p>
      <p className={`mt-1 text-xl font-semibold ${valueTone}`}>{value}</p>
      {sub ? <p className="mt-0.5 text-xs text-black/45">{sub}</p> : null}
    </Card>
  );
}

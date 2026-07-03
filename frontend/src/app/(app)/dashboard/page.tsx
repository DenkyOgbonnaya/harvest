"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Button, Card, CardHeader } from "@/components/ui";

export default function Dashboard() {
  const coops = useQuery({
    queryKey: ["cooperatives"],
    queryFn: api.listCooperatives,
  });

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Cooperatives</h1>
          <p className="mt-1 text-black/55">
            Register a cooperative, onboard its farmers, and watch a
            buyer&apos;s single payment fan out the instant it settles.
          </p>
        </div>
        <Link href="/dashboard/new">
          <Button>+ Register cooperative</Button>
        </Link>
      </div>

      <Card>
        <CardHeader title="Your cooperatives" />
        {coops.isLoading ? (
          <p className="px-5 py-6 text-sm text-black/50">Loading…</p>
        ) : coops.data && coops.data.length > 0 ? (
          <ul className="divide-y divide-black/8">
            {coops.data.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/cooperatives/${c.id}`}
                  className="flex items-center justify-between gap-3 px-5 py-4 hover:bg-black/2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{c.name}</p>
                    <p className="mt-0.5 text-xs text-black/45">
                      {[c.lga, c.state].filter(Boolean).join(", ") || "—"}
                      {c.contactPerson ? ` · ${c.contactPerson}` : ""}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-xs text-black/40">
                      pool a/c {c.poolVirtualAccountNumber ?? "—"} ·{" "}
                      {c.poolBankName ?? ""}
                    </p>
                  </div>
                  <div className="shrink-0 whitespace-nowrap text-right text-sm text-black/55">
                    <span>{c._count?.farmers ?? 0} farmers</span>
                    <span className="mx-2 text-black/20">·</span>
                    <span>{c._count?.settlements ?? 0} settlements</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="px-5 py-10 text-center">
            <p className="text-sm text-black/50">No cooperatives yet.</p>
            <Link href="/dashboard/new">
              <Button className="mt-3">+ Register your first cooperative</Button>
            </Link>
          </div>
        )}
      </Card>
    </div>
  );
}

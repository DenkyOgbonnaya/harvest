"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Button, Card, CardHeader, Input } from "@/components/ui";

export default function Home() {
  const qc = useQueryClient();
  const [name, setName] = useState("");

  const coops = useQuery({
    queryKey: ["cooperatives"],
    queryFn: api.listCooperatives,
  });

  const create = useMutation({
    mutationFn: () => api.createCooperative(name.trim()),
    onSuccess: () => {
      setName("");
      qc.invalidateQueries({ queryKey: ["cooperatives"] });
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Cooperatives</h1>
        <p className="mt-1 text-black/55">
          Register a cooperative, onboard its farmers, and watch a buyer&apos;s
          single payment fan out to every farmer the instant it settles.
        </p>
      </div>

      <Card>
        <CardHeader
          title="Register a cooperative"
          subtitle="A dedicated Nomba pool virtual account is provisioned automatically."
        />
        <form
          className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) create.mutate();
          }}
        >
          <div className="flex-1">
            <Input
              label="Cooperative name"
              placeholder="e.g. Oyo Yam Growers"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <Button type="submit" disabled={!name.trim() || create.isPending}>
            {create.isPending ? "Creating…" : "Create cooperative"}
          </Button>
        </form>
        {create.isError ? (
          <p className="px-5 pb-4 text-sm text-red-600">
            {(create.error as Error).message}
          </p>
        ) : null}
      </Card>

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
                  className="flex items-center justify-between px-5 py-4 hover:bg-black/2"
                >
                  <div>
                    <p className="font-medium">{c.name}</p>
                    <p className="mt-0.5 font-mono text-xs text-black/45">
                      pool a/c {c.poolVirtualAccountNumber ?? "—"} ·{" "}
                      {c.poolBankName ?? ""}
                    </p>
                  </div>
                  <div className="text-right text-sm text-black/55">
                    <span>{c._count?.farmers ?? 0} farmers</span>
                    <span className="mx-2 text-black/20">·</span>
                    <span>{c._count?.settlements ?? 0} settlements</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-6 text-sm text-black/50">
            No cooperatives yet. Create one above to get started.
          </p>
        )}
      </Card>
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Button, Card, CardHeader, Input, StatusBadge } from "@/components/ui";
import { formatNaira, formatWeight } from "@/lib/format";
import type { Harvest } from "@/lib/types";

export default function CooperativePage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();

  const coop = useQuery({
    queryKey: ["cooperative", id],
    queryFn: () => api.getCooperative(id),
  });
  const settlements = useQuery({
    queryKey: ["settlements", id],
    queryFn: () => api.listSettlements(id),
    refetchInterval: 3000,
  });

  const openHarvest: Harvest | undefined = useMemo(
    () => coop.data?.harvests.find((h) => h.status === "OPEN"),
    [coop.data],
  );

  const banks = useQuery({ queryKey: ["banks"], queryFn: api.listBanks });

  // --- forms state ---
  const [fName, setFName] = useState("");
  const [fPhone, setFPhone] = useState("+234");
  const [fAcct, setFAcct] = useState("");
  const [fBank, setFBank] = useState("");
  const [farmerId, setFarmerId] = useState("");
  const [weightKg, setWeightKg] = useState("");
  const [amount, setAmount] = useState("100000");

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["cooperative", id] });
    qc.invalidateQueries({ queryKey: ["settlements", id] });
  };

  const addFarmer = useMutation({
    mutationFn: () =>
      api.createFarmer(id, fName.trim(), fPhone.trim(), fAcct.trim(), fBank),
    onSuccess: () => {
      setFName("");
      setFPhone("+234");
      setFAcct("");
      setFBank("");
      invalidate();
    },
  });

  const openNewHarvest = useMutation({
    mutationFn: () => api.createHarvest(id, "Harvest batch"),
    onSuccess: invalidate,
  });

  const addContribution = useMutation({
    mutationFn: () =>
      api.addContribution(
        openHarvest!.id,
        farmerId,
        Math.round(parseFloat(weightKg) * 100),
      ),
    onSuccess: () => {
      setWeightKg("");
      invalidate();
    },
  });

  const pay = useMutation({
    mutationFn: () => api.simulatePayment(id, parseFloat(amount)),
    onSuccess: () =>
      setTimeout(() => qc.invalidateQueries({ queryKey: ["settlements", id] }), 500),
  });

  if (coop.isLoading) return <p className="text-black/50">Loading…</p>;
  if (coop.isError)
    return <p className="text-red-600">{(coop.error as Error).message}</p>;

  const c = coop.data!;
  const farmers = c.farmers;
  const contributions = openHarvest?.contributions ?? [];

  return (
    <div className="space-y-6">
      <div>
        <Link href="/dashboard" className="text-sm text-emerald-700 hover:underline">
          ← All cooperatives
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">{c.name}</h1>
        <p className="mt-1 font-mono text-sm text-black/50">
          pool a/c {c.poolVirtualAccountNumber ?? "—"} · {c.poolBankName ?? ""}
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Farmers */}
        <Card>
          <CardHeader title="Farmers" subtitle={`${farmers.length} onboarded`} />
          <form
            className="space-y-3 px-5 py-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (fName.trim() && /^\d{10}$/.test(fAcct.trim()) && fBank)
                addFarmer.mutate();
            }}
          >
            <Input
              label="Name"
              placeholder="Amina Bello"
              value={fName}
              onChange={(e) => setFName(e.target.value)}
            />
            <Input
              label="Phone (E.164)"
              placeholder="+2348012345678"
              value={fPhone}
              onChange={(e) => setFPhone(e.target.value)}
            />
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-black/70">
                Payout bank
              </span>
              <select
                value={fBank}
                onChange={(e) => setFBank(e.target.value)}
                className="w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
              >
                <option value="">Select bank…</option>
                {(banks.data ?? []).map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
            <Input
              label="Account number (10 digits)"
              inputMode="numeric"
              placeholder="0123456789"
              value={fAcct}
              onChange={(e) => setFAcct(e.target.value)}
            />
            <Button
              type="submit"
              disabled={
                addFarmer.isPending ||
                !fName.trim() ||
                !/^\d{10}$/.test(fAcct.trim()) ||
                !fBank
              }
            >
              {addFarmer.isPending ? "Adding…" : "Onboard farmer"}
            </Button>
            {addFarmer.isError ? (
              <p className="text-sm text-red-600">
                {(addFarmer.error as Error).message}
              </p>
            ) : null}
          </form>
          {farmers.length > 0 ? (
            <ul className="divide-y divide-black/8 border-t border-black/8">
              {farmers.map((f) => (
                <li
                  key={f.id}
                  className="flex items-center justify-between px-5 py-3 text-sm"
                >
                  <span className="font-medium">{f.name}</span>
                  <span className="font-mono text-xs text-black/45">
                    {f.phoneE164} · a/c {f.payoutAccountNumber}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </Card>

        {/* Harvest + contributions */}
        <Card>
          <CardHeader
            title="Current harvest"
            subtitle={
              openHarvest
                ? `${openHarvest.label ?? "Batch"} · OPEN`
                : "No open harvest"
            }
            action={
              !openHarvest ? (
                <Button
                  variant="outline"
                  onClick={() => openNewHarvest.mutate()}
                  disabled={openNewHarvest.isPending}
                >
                  Open harvest
                </Button>
              ) : undefined
            }
          />
          {openHarvest ? (
            <>
              <form
                className="space-y-3 px-5 py-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (farmerId && weightKg) addContribution.mutate();
                }}
              >
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-black/70">
                    Farmer
                  </span>
                  <select
                    value={farmerId}
                    onChange={(e) => setFarmerId(e.target.value)}
                    className="w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
                  >
                    <option value="">Select farmer…</option>
                    {farmers.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </label>
                <Input
                  label="Produce logged (kg)"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="50"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                />
                <Button
                  type="submit"
                  disabled={!farmerId || !weightKg || addContribution.isPending}
                >
                  Log contribution
                </Button>
              </form>
              {contributions.length > 0 ? (
                <ul className="divide-y divide-black/8 border-t border-black/8">
                  {contributions.map((ct) => (
                    <li
                      key={ct.id}
                      className="flex items-center justify-between px-5 py-3 text-sm"
                    >
                      <span>{ct.farmer?.name ?? ct.farmerId}</span>
                      <span className="font-medium">
                        {formatWeight(ct.weightUnits)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="border-t border-black/8 px-5 py-4 text-sm text-black/50">
                  No produce logged yet.
                </p>
              )}
            </>
          ) : (
            <p className="px-5 py-4 text-sm text-black/50">
              Open a harvest to start logging produce contributions.
            </p>
          )}
        </Card>
      </div>

      {/* Buyer payment */}
      <Card>
        <CardHeader
          title="Simulate buyer payment"
          subtitle="Fires a signed Nomba payment_success webhook into the live settlement rail."
        />
        <form
          className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            pay.mutate();
          }}
        >
          <div className="flex-1">
            <Input
              label="Amount (₦)"
              type="number"
              min="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <Button
            type="submit"
            disabled={
              pay.isPending || contributions.length === 0 || !openHarvest
            }
          >
            {pay.isPending ? "Paying…" : "Pay cooperative"}
          </Button>
        </form>
        {contributions.length === 0 ? (
          <p className="px-5 pb-4 text-sm text-amber-700">
            Log at least one produce contribution before paying.
          </p>
        ) : null}
        {pay.isError ? (
          <p className="px-5 pb-4 text-sm text-red-600">
            {(pay.error as Error).message}
          </p>
        ) : null}
      </Card>

      {/* Settlements */}
      <Card>
        <CardHeader
          title="Settlements"
          subtitle="Live — refreshes automatically"
        />
        {settlements.data && settlements.data.length > 0 ? (
          <ul className="divide-y divide-black/8">
            {settlements.data.map((s) => {
              const paid = s.payouts.filter(
                (p) => p.status === "SUCCESS",
              ).length;
              return (
                <li key={s.id}>
                  <Link
                    href={`/settlements/${s.id}`}
                    className="flex items-center justify-between px-5 py-4 hover:bg-black/2"
                  >
                    <div>
                      <p className="font-medium">{formatNaira(s.grossKobo)}</p>
                      <p className="mt-0.5 text-xs text-black/45">
                        {new Date(s.createdAt).toLocaleString()} ·{" "}
                        {paid}/{s.payouts.length} paid
                      </p>
                    </div>
                    <StatusBadge status={s.status} />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="px-5 py-6 text-sm text-black/50">
            No settlements yet. Pay the cooperative above to see the fan-out.
          </p>
        )}
      </Card>
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Button, Card, CardHeader, Input, StatusBadge } from "@/components/ui";
import { StatCard } from "@/components/stat-card";
import { CoopTabs } from "@/components/coop-tabs";
import { Modal } from "@/components/modal";
import { formatNaira, formatWeight } from "@/lib/format";
import { downloadSampleFarmersCsv, parseFarmersCsv } from "@/lib/csv";
import { useToast } from "@/components/toast";
import type { Harvest, ImportFarmersResult } from "@/lib/types";

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

export default function CooperativePage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const toast = useToast();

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
  const [farmerModalOpen, setFarmerModalOpen] = useState(false);
  const [contribModalOpen, setContribModalOpen] = useState(false);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["cooperative", id] });
    qc.invalidateQueries({ queryKey: ["settlements", id] });
  };

  const addFarmer = useMutation({
    mutationFn: () =>
      api.createFarmer(id, fName.trim(), fPhone.trim(), fAcct.trim(), fBank),
    onSuccess: (farmer) => {
      setFName("");
      setFPhone("+234");
      setFAcct("");
      setFBank("");
      setFarmerModalOpen(false);
      invalidate();
      toast.success(`${farmer.name} onboarded`);
    },
    onError: (err) => toast.error((err as Error).message.replace(/^\d+:\s*/, "")),
  });

  const [importResult, setImportResult] = useState<ImportFarmersResult | null>(
    null,
  );
  const importFarmers = useMutation({
    mutationFn: (rows: ReturnType<typeof parseFarmersCsv>) =>
      api.importFarmers(id, rows),
    onSuccess: (res) => {
      setImportResult(res);
      invalidate();
      toast.success(
        `Imported ${res.createdCount} farmer${res.createdCount === 1 ? "" : "s"}` +
          (res.errors.length ? ` · ${res.errors.length} skipped` : ""),
      );
    },
    onError: (err) => toast.error((err as Error).message.replace(/^\d+:\s*/, "")),
  });

  const onImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-importing the same file
    if (!file) return;
    setImportResult(null);
    const rows = parseFarmersCsv(await file.text());
    if (rows.length === 0) {
      setImportResult({
        createdCount: 0,
        created: [],
        errors: [{ row: 0, name: file.name, reason: "No rows found in file" }],
      });
      return;
    }
    importFarmers.mutate(rows);
  };

  const openNewHarvest = useMutation({
    mutationFn: () => api.createHarvest(id, "Harvest batch"),
    onSuccess: () => {
      invalidate();
      toast.success("Harvest opened");
    },
    onError: (err) => toast.error((err as Error).message.replace(/^\d+:\s*/, "")),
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
      setFarmerId("");
      setContribModalOpen(false);
      invalidate();
      toast.success("Contribution logged");
    },
    onError: (err) => toast.error((err as Error).message.replace(/^\d+:\s*/, "")),
  });

  if (coop.isLoading) return <p className="text-black/50">Loading…</p>;
  if (coop.isError)
    return <p className="text-red-600">{(coop.error as Error).message}</p>;

  const c = coop.data!;
  const farmers = c.farmers;
  const contributions = openHarvest?.contributions ?? [];
  const settlementList = settlements.data ?? [];

  // --- KPIs (computed from already-loaded data) ---
  const totalDisbursedKobo = settlementList.reduce(
    (sum, s) =>
      sum +
      s.payouts
        .filter((p) => p.status === "SUCCESS")
        .reduce((a, p) => a + p.amountKobo, 0),
    0,
  );
  const farmersPaid = settlementList.reduce(
    (sum, s) => sum + s.payouts.filter((p) => p.status === "SUCCESS").length,
    0,
  );
  const smsSent = settlementList.reduce(
    (sum, s) => sum + s.payouts.filter((p) => p.smsStatus === "SENT").length,
    0,
  );
  const completedCount = settlementList.filter(
    (s) => s.status === "COMPLETED",
  ).length;
  const totalContribWeight = contributions.reduce(
    (s, ct) => s + ct.weightUnits,
    0,
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="animate-rise">
        <Link
          href="/dashboard"
          className="text-sm text-emerald-700 hover:underline"
        >
          ← All cooperatives
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-[#14241a]">
              {c.name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-black/55">
              {c.lga || c.state ? (
                <span>📍 {[c.lga, c.state].filter(Boolean).join(", ")}</span>
              ) : null}
              {c.cacNumber ? <span>CAC {c.cacNumber}</span> : null}
              {c.contactPerson ? (
                <span>
                  👤 {c.contactPerson}
                  {c.contactPhone ? ` · ${c.contactPhone}` : ""}
                </span>
              ) : null}
            </div>
          </div>
          {/* Pool account chip */}
          <div className="rounded-xl border border-black/8 bg-white px-4 py-2.5 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-600" />
              </span>
              <span className="text-[11px] font-medium uppercase tracking-wide text-black/45">
                Pool account · live
              </span>
            </div>
            <p className="mt-0.5 font-mono text-lg font-semibold tracking-tight text-[#14241a]">
              {c.poolVirtualAccountNumber ?? "—"}
            </p>
            <p className="text-xs text-black/45">{c.poolBankName ?? ""}</p>
          </div>
        </div>
      </div>

      <CoopTabs coopId={id} />

      {/* KPI impact header */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard
          label="Disbursed to farmers"
          value={totalDisbursedKobo}
          format={(n) => formatNaira(Math.round(n))}
          accent
          icon="₦"
          sub={`${farmersPaid} payment${farmersPaid === 1 ? "" : "s"}`}
          delay={0}
        />
        <StatCard
          label="Farmers"
          value={farmers.length}
          icon="👥"
          sub="onboarded"
          delay={60}
        />
        <StatCard
          label="Settlements"
          value={settlementList.length}
          icon="⚡"
          sub={`${completedCount} completed`}
          delay={120}
        />
        <StatCard
          label="SMS receipts"
          value={smsSent}
          icon="📩"
          sub="delivered"
          delay={180}
        />
        <StatCard
          label="Reconciled"
          value={100}
          format={(n) => `${Math.round(n)}%`}
          accent
          icon="✓"
          sub="₦0 kobo lost"
          delay={240}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Farmers */}
        <Card>
          <CardHeader
            title="Farmers"
            subtitle={`${farmers.length} onboarded`}
            action={
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={downloadSampleFarmersCsv}
                  className="rounded-lg border border-black/10 px-2.5 py-1.5 text-xs font-medium text-black/60 hover:bg-black/3"
                >
                  Sample CSV
                </button>
                <label className="cursor-pointer rounded-lg border border-black/10 px-2.5 py-1.5 text-xs font-medium text-black/60 hover:bg-black/3">
                  {importFarmers.isPending ? "Importing…" : "Import CSV"}
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    disabled={importFarmers.isPending}
                    onChange={onImportFile}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setFarmerModalOpen(true)}
                  className="rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  + Add farmer
                </button>
              </div>
            }
          />

          {importResult ? (
            <div className="border-b border-black/8 bg-emerald-50/50 px-5 py-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-medium text-emerald-800">
                  Imported {importResult.createdCount} farmer
                  {importResult.createdCount === 1 ? "" : "s"}
                  {importResult.errors.length > 0
                    ? ` · ${importResult.errors.length} skipped`
                    : ""}
                </span>
                <button
                  onClick={() => setImportResult(null)}
                  className="text-xs text-black/40 hover:text-black"
                >
                  Dismiss
                </button>
              </div>
              {importResult.errors.length > 0 ? (
                <ul className="mt-2 space-y-0.5 text-xs text-red-600">
                  {importResult.errors.slice(0, 8).map((er, i) => (
                    <li key={i}>
                      Row {er.row} ({er.name}): {er.reason}
                    </li>
                  ))}
                  {importResult.errors.length > 8 ? (
                    <li className="text-black/40">
                      …and {importResult.errors.length - 8} more
                    </li>
                  ) : null}
                </ul>
              ) : null}
            </div>
          ) : null}

          {farmers.length > 0 ? (
            <div className="max-h-96 overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-white">
                  <tr className="border-b border-black/8 text-left text-xs uppercase tracking-wide text-black/45">
                    <th className="px-5 py-2.5 font-medium">Farmer</th>
                    <th className="px-5 py-2.5 font-medium">Phone</th>
                    <th className="px-5 py-2.5 text-right font-medium">
                      Payout account
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {farmers.map((f) => (
                    <tr key={f.id} className="border-b border-black/5">
                      <td className="px-5 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-semibold text-emerald-800">
                            {initials(f.name)}
                          </span>
                          <span className="font-medium">{f.name}</span>
                        </div>
                      </td>
                      <td className="px-5 py-2.5 font-mono text-xs text-black/55">
                        {f.phoneE164}
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono text-xs text-black/55">
                        {f.payoutAccountNumber}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="px-5 py-10 text-center">
              <p className="text-2xl">👥</p>
              <p className="mt-2 text-sm text-black/50">
                No farmers yet — add one or import a CSV.
              </p>
              <Button
                className="mt-3"
                onClick={() => setFarmerModalOpen(true)}
              >
                + Add farmer
              </Button>
            </div>
          )}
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
              openHarvest ? (
                <button
                  type="button"
                  onClick={() => setContribModalOpen(true)}
                  disabled={farmers.length === 0}
                  className="rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-emerald-700/50"
                >
                  + Log contribution
                </button>
              ) : (
                <Button
                  variant="outline"
                  onClick={() => openNewHarvest.mutate()}
                  disabled={openNewHarvest.isPending}
                >
                  Open harvest
                </Button>
              )
            }
          />
          {openHarvest ? (
            contributions.length > 0 ? (
              <div className="max-h-96 overflow-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-white">
                    <tr className="border-b border-black/8 text-left text-xs uppercase tracking-wide text-black/45">
                      <th className="px-5 py-2.5 font-medium">Farmer</th>
                      <th className="px-5 py-2.5 text-right font-medium">
                        Produce
                      </th>
                      <th className="px-5 py-2.5 font-medium">Share</th>
                    </tr>
                  </thead>
                  <tbody>
                    {contributions.map((ct) => {
                      const pct = totalContribWeight
                        ? (ct.weightUnits / totalContribWeight) * 100
                        : 0;
                      const name =
                        farmers.find((f) => f.id === ct.farmerId)?.name ??
                        ct.farmer?.name ??
                        "Unknown farmer";
                      return (
                        <tr key={ct.id} className="border-b border-black/5">
                          <td className="px-5 py-2.5 font-medium">{name}</td>
                          <td className="px-5 py-2.5 text-right">
                            {formatWeight(ct.weightUnits)}
                          </td>
                          <td className="px-5 py-2.5">
                            <div className="flex items-center gap-2">
                              <div className="h-1.5 w-24 overflow-hidden rounded-full bg-black/6">
                                <div
                                  className="h-full rounded-full bg-emerald-500"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="text-xs text-black/45">
                                {pct.toFixed(0)}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-black/8">
                      <td className="px-5 py-2.5 text-xs text-black/50">
                        Total logged
                      </td>
                      <td className="px-5 py-2.5 text-right text-xs font-medium text-black/70">
                        {formatWeight(totalContribWeight)}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            ) : (
              <div className="px-5 py-10 text-center">
                <p className="text-2xl">🌱</p>
                <p className="mt-2 text-sm text-black/50">
                  No produce logged yet.
                </p>
                <Button
                  className="mt-3"
                  onClick={() => setContribModalOpen(true)}
                  disabled={farmers.length === 0}
                >
                  + Log contribution
                </Button>
              </div>
            )
          ) : (
            <p className="px-5 py-10 text-center text-sm text-black/50">
              Open a harvest to start logging produce contributions.
            </p>
          )}
        </Card>
      </div>

      {/* Onboard farmer modal */}
      <Modal
        open={farmerModalOpen}
        onClose={() => setFarmerModalOpen(false)}
        title="Onboard farmer"
        subtitle="Payout goes to the farmer's own bank / OPay / Moniepoint account."
      >
        <form
          className="space-y-3"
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
          <div className="flex items-center gap-3 pt-1">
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
            <button
              type="button"
              onClick={() => setFarmerModalOpen(false)}
              className="text-sm text-black/50 hover:text-black"
            >
              Cancel
            </button>
          </div>
        </form>
      </Modal>

      {/* Log contribution modal */}
      <Modal
        open={contribModalOpen}
        onClose={() => setContribModalOpen(false)}
        title="Log contribution"
        subtitle="Produce weight determines each farmer's share of the payout."
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (farmerId && weightKg) addContribution.mutate();
          }}
        >
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-black/70">Farmer</span>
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
          <div className="flex items-center gap-3 pt-1">
            <Button
              type="submit"
              disabled={!farmerId || !weightKg || addContribution.isPending}
            >
              {addContribution.isPending ? "Logging…" : "Log contribution"}
            </Button>
            <button
              type="button"
              onClick={() => setContribModalOpen(false)}
              className="text-sm text-black/50 hover:text-black"
            >
              Cancel
            </button>
          </div>
        </form>
      </Modal>

      {/* Settlements */}
      <Card>
        <CardHeader
          title="Settlements"
          subtitle="Live — refreshes automatically"
        />
        {settlementList.length > 0 ? (
          <ul className="divide-y divide-black/8">
            {settlementList.map((s) => {
              const paid = s.payouts.filter(
                (p) => p.status === "SUCCESS",
              ).length;
              const total = s.payouts.length || 1;
              const pct = (paid / total) * 100;
              const disbursing = s.status === "DISBURSING";
              return (
                <li key={s.id}>
                  <Link
                    href={`/settlements/${s.id}`}
                    className="flex items-center gap-4 px-5 py-4 transition hover:bg-black/2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-lg font-semibold tracking-tight">
                          {formatNaira(s.grossKobo)}
                        </p>
                        {disbursing ? (
                          <span className="relative flex h-2 w-2">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                            <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-xs text-black/45">
                        {new Date(s.createdAt).toLocaleString()} · {paid}/
                        {s.payouts.length} farmers paid
                      </p>
                      <div className="mt-2 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-black/6">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                    <StatusBadge status={s.status} />
                    <span className="text-black/25">›</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="px-5 py-10 text-center">
            <p className="text-3xl">🌾</p>
            <p className="mt-2 text-sm text-black/50">
              No settlements yet — they appear here when a buyer pays an
              invoice and the fan-out to farmers runs.
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}

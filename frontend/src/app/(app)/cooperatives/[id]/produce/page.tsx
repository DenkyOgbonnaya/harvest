"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Button, Card, CardHeader, Input, StatusBadge } from "@/components/ui";
import { Modal } from "@/components/modal";
import { CoopHeader } from "@/components/coop-header";
import { useToast } from "@/components/toast";
import { formatNaira, formatQuantity } from "@/lib/format";
import { CROPS, GRADES, PRODUCE_UNITS } from "@/lib/crops";
import type { ProduceRecord } from "@/lib/types";

const selectClass =
  "w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20";

const today = () => new Date().toISOString().slice(0, 10);

const emptyForm = () => ({
  farmerId: "",
  crop: "",
  variety: "",
  grade: "A" as (typeof GRADES)[number],
  quantity: "",
  unit: "KG" as (typeof PRODUCE_UNITS)[number],
  warehouse: "",
  dateReceived: today(),
  notes: "",
  unitPriceNaira: "",
});

export default function ProducePage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const toast = useToast();

  const [crop, setCrop] = useState("");
  const [farmerId, setFarmerId] = useState("");
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");

  const filters = { crop, farmerId, status, q };
  const produce = useQuery({
    queryKey: ["produce", id, filters],
    queryFn: () => api.listProduce(id, filters),
  });
  const coop = useQuery({
    queryKey: ["cooperative", id],
    queryFn: () => api.getCooperative(id),
  });
  const prices = useQuery({
    queryKey: ["market-prices", id],
    queryFn: () => api.listMarketPrices(id),
  });

  const farmers = coop.data?.farmers ?? [];

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ProduceRecord | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [priceOpen, setPriceOpen] = useState(false);

  // Prefilled market price for the currently-chosen crop + unit.
  const marketDefault = useMemo(() => {
    const m = prices.data?.find(
      (p) => p.crop === form.crop && p.unit === form.unit,
    );
    return m ? m.unitPriceKobo / 100 : null;
  }, [prices.data, form.crop, form.unit]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setOpen(true);
  };
  const openEdit = (r: ProduceRecord) => {
    setEditing(r);
    setForm({
      farmerId: r.farmerId,
      crop: r.crop,
      variety: r.variety ?? "",
      grade: r.grade,
      quantity: String(r.quantity / 100),
      unit: r.unit,
      warehouse: r.warehouse ?? "",
      dateReceived: r.dateReceived.slice(0, 10),
      notes: r.notes ?? "",
      unitPriceNaira: String(r.unitPriceKobo / 100),
    });
    setOpen(true);
  };

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        farmerId: form.farmerId,
        crop: form.crop.trim(),
        variety: form.variety.trim() || undefined,
        grade: form.grade,
        quantity: parseFloat(form.quantity),
        unit: form.unit,
        warehouse: form.warehouse.trim() || undefined,
        dateReceived: form.dateReceived
          ? new Date(form.dateReceived).toISOString()
          : undefined,
        notes: form.notes.trim() || undefined,
        unitPriceNaira: form.unitPriceNaira
          ? parseFloat(form.unitPriceNaira)
          : undefined,
      };
      return editing
        ? api.updateProduce(editing.id, payload)
        : api.createProduce(id, payload);
    },
    onSuccess: () => {
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["produce", id] });
      toast.success(editing ? "Record updated" : "Produce logged");
    },
    onError: (err) =>
      toast.error((err as Error).message.replace(/^\d+:\s*/, "")),
  });

  const remove = useMutation({
    mutationFn: (recordId: string) => api.deleteProduce(recordId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["produce", id] });
      toast.success("Record deleted");
    },
    onError: (err) =>
      toast.error((err as Error).message.replace(/^\d+:\s*/, "")),
  });

  const savePrice = useMutation({
    mutationFn: (p: { crop: string; unit: string; naira: number }) =>
      api.upsertMarketPrice(
        id,
        p.crop,
        p.unit as (typeof PRODUCE_UNITS)[number],
        p.naira,
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["market-prices", id] });
      toast.success("Market price saved");
    },
    onError: (err) =>
      toast.error((err as Error).message.replace(/^\d+:\s*/, "")),
  });

  const records = produce.data ?? [];
  const cropOptions = useMemo(() => {
    const set = new Set<string>(CROPS);
    (produce.data ?? []).forEach((r) => set.add(r.crop));
    return [...set].sort();
  }, [produce.data]);

  const canSave =
    form.farmerId &&
    form.crop.trim().length >= 2 &&
    parseFloat(form.quantity) > 0;

  return (
    <div className="space-y-6">
      <CoopHeader coopId={id} />

      <Card>
        <CardHeader
          title="Produce intake"
          subtitle="Each record is one farmer's delivery"
          action={
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setPriceOpen(true)}>
                Market prices
              </Button>
              <Button onClick={openCreate}>+ Log produce</Button>
            </div>
          }
        />

        {/* Filters */}
        <div className="grid grid-cols-1 gap-2 border-b border-black/8 px-5 py-3 sm:grid-cols-4">
          <input
            className={selectClass}
            placeholder="Search crop, farmer, warehouse…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <select
            className={selectClass}
            value={crop}
            onChange={(e) => setCrop(e.target.value)}
          >
            <option value="">All crops</option>
            {cropOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            className={selectClass}
            value={farmerId}
            onChange={(e) => setFarmerId(e.target.value)}
          >
            <option value="">All farmers</option>
            {farmers.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
          <select
            className={selectClass}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">All statuses</option>
            <option value="AVAILABLE">Available</option>
            <option value="ASSIGNED">Assigned to batch</option>
            <option value="SOLD">Sold</option>
          </select>
        </div>

        {produce.isLoading ? (
          <p className="px-5 py-6 text-sm text-black/50">Loading…</p>
        ) : records.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm text-black/50">No produce records.</p>
            <Button className="mt-3" onClick={openCreate}>
              + Log your first delivery
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-black/8 text-left text-xs uppercase tracking-wide text-black/45">
                  <th className="px-5 py-2.5 font-medium">Farmer</th>
                  <th className="px-5 py-2.5 font-medium">Crop</th>
                  <th className="px-5 py-2.5 font-medium">Grade</th>
                  <th className="px-5 py-2.5 text-right font-medium">Quantity</th>
                  <th className="px-5 py-2.5 font-medium">Warehouse</th>
                  <th className="px-5 py-2.5 font-medium">Received</th>
                  <th className="px-5 py-2.5 text-right font-medium">
                    Est. value
                  </th>
                  <th className="px-5 py-2.5 font-medium">Status</th>
                  <th className="px-5 py-2.5 text-right font-medium" />
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r.id} className="border-b border-black/5">
                    <td className="px-5 py-3 font-medium">
                      {r.farmer?.name ?? "—"}
                    </td>
                    <td className="px-5 py-3">
                      {r.crop}
                      {r.variety ? (
                        <span className="text-black/45"> · {r.variety}</span>
                      ) : null}
                    </td>
                    <td className="px-5 py-3">{r.grade}</td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {formatQuantity(r.quantity, r.unit)}
                    </td>
                    <td className="px-5 py-3 text-black/60">
                      {r.warehouse || "—"}
                    </td>
                    <td className="px-5 py-3 text-black/60">
                      {r.dateReceived.slice(0, 10)}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {formatNaira(r.estimatedValueKobo)}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-5 py-3 text-right">
                      {r.status === "AVAILABLE" ? (
                        <>
                          <button
                            onClick={() => openEdit(r)}
                            className="text-sm text-emerald-700 hover:underline"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => remove.mutate(r.id)}
                            className="ml-3 text-sm text-red-600 hover:underline"
                          >
                            Delete
                          </button>
                        </>
                      ) : (
                        <span className="text-xs text-black/30">locked</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add / edit record */}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Edit produce record" : "Log produce"}
        subtitle={editing ? undefined : "Record one farmer's delivery"}
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-black/70">Farmer</span>
            <select
              className={selectClass}
              value={form.farmerId}
              onChange={(e) => setForm({ ...form, farmerId: e.target.value })}
              required
            >
              <option value="">Select farmer…</option>
              {farmers.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-black/70">Crop</span>
              <input
                className={selectClass}
                list="crop-list"
                value={form.crop}
                onChange={(e) => setForm({ ...form, crop: e.target.value })}
                required
              />
              <datalist id="crop-list">
                {CROPS.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </label>
            <Input
              label="Variety (optional)"
              value={form.variety}
              onChange={(e) => setForm({ ...form, variety: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-black/70">Grade</span>
              <select
                className={selectClass}
                value={form.grade}
                onChange={(e) =>
                  setForm({
                    ...form,
                    grade: e.target.value as (typeof GRADES)[number],
                  })
                }
              >
                {GRADES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </label>
            <Input
              label="Quantity"
              type="number"
              step="0.01"
              min="0"
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: e.target.value })}
              required
            />
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-black/70">Unit</span>
              <select
                className={selectClass}
                value={form.unit}
                onChange={(e) =>
                  setForm({
                    ...form,
                    unit: e.target.value as (typeof PRODUCE_UNITS)[number],
                  })
                }
              >
                {PRODUCE_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Warehouse / center"
              value={form.warehouse}
              onChange={(e) => setForm({ ...form, warehouse: e.target.value })}
            />
            <Input
              label="Date received"
              type="date"
              value={form.dateReceived}
              onChange={(e) =>
                setForm({ ...form, dateReceived: e.target.value })
              }
            />
          </div>

          <div>
            <Input
              label="Unit price (₦)"
              type="number"
              step="0.01"
              min="0"
              placeholder={
                marketDefault != null
                  ? `Market: ₦${marketDefault.toLocaleString("en-US")}`
                  : "Enter estimated price"
              }
              value={form.unitPriceNaira}
              onChange={(e) =>
                setForm({ ...form, unitPriceNaira: e.target.value })
              }
            />
            {marketDefault != null && !form.unitPriceNaira ? (
              <p className="mt-1 text-xs text-black/45">
                Leave blank to use the market price (₦
                {marketDefault.toLocaleString("en-US")}/{form.unit}).
              </p>
            ) : null}
          </div>

          <Input
            label="Notes (optional)"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={!canSave || save.isPending}>
              {save.isPending ? "Saving…" : editing ? "Save" : "Log produce"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Market prices */}
      <MarketPriceModal
        open={priceOpen}
        onClose={() => setPriceOpen(false)}
        prices={prices.data ?? []}
        onSave={(crop, unit, naira) =>
          savePrice.mutate({ crop, unit, naira })
        }
        saving={savePrice.isPending}
      />
    </div>
  );
}

function MarketPriceModal({
  open,
  onClose,
  prices,
  onSave,
  saving,
}: {
  open: boolean;
  onClose: () => void;
  prices: { crop: string; unit: string; unitPriceKobo: number }[];
  onSave: (crop: string, unit: string, naira: number) => void;
  saving: boolean;
}) {
  const [crop, setCrop] = useState("");
  const [unit, setUnit] = useState<(typeof PRODUCE_UNITS)[number]>("KG");
  const [naira, setNaira] = useState("");

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Market prices"
      subtitle="Default unit prices used when logging produce"
    >
      <div className="space-y-4">
        {prices.length > 0 ? (
          <ul className="divide-y divide-black/8 rounded-lg border border-black/8">
            {prices.map((p) => (
              <li
                key={`${p.crop}-${p.unit}`}
                className="flex items-center justify-between px-3 py-2 text-sm"
              >
                <span>
                  {p.crop}{" "}
                  <span className="text-black/45">/ {p.unit}</span>
                </span>
                <span className="font-medium tabular-nums">
                  ₦{(p.unitPriceKobo / 100).toLocaleString("en-US")}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-black/50">No prices set yet.</p>
        )}

        <form
          className="grid grid-cols-3 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (crop.trim() && parseFloat(naira) > 0) {
              onSave(crop.trim(), unit, parseFloat(naira));
              setNaira("");
            }
          }}
        >
          <input
            className={selectClass}
            list="crop-list-price"
            placeholder="Crop"
            value={crop}
            onChange={(e) => setCrop(e.target.value)}
          />
          <datalist id="crop-list-price">
            {CROPS.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <select
            className={selectClass}
            value={unit}
            onChange={(e) =>
              setUnit(e.target.value as (typeof PRODUCE_UNITS)[number])
            }
          >
            {PRODUCE_UNITS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
          <input
            className={selectClass}
            type="number"
            step="0.01"
            min="0"
            placeholder="₦ / unit"
            value={naira}
            onChange={(e) => setNaira(e.target.value)}
          />
          <div className="col-span-3 flex justify-end">
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save price"}
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}

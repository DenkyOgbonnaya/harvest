"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Button, Card, CardHeader, Input, StatusBadge } from "@/components/ui";
import { StatCard } from "@/components/stat-card";
import { Modal } from "@/components/modal";
import { useToast } from "@/components/toast";
import { formatNaira, formatQuantity, formatUnit } from "@/lib/format";

const selectClass =
  "w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20";

export default function BatchDetailPage() {
  const { id, batchId } = useParams<{ id: string; batchId: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();

  const batch = useQuery({
    queryKey: ["batch", batchId],
    queryFn: () => api.getBatch(batchId),
  });
  const buyers = useQuery({
    queryKey: ["buyers", id],
    queryFn: () => api.listBuyers(id),
  });

  const [invoiceOpen, setInvoiceOpen] = useState(false);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["batch", batchId] });
    qc.invalidateQueries({ queryKey: ["batches", id] });
    qc.invalidateQueries({ queryKey: ["produce", id] });
  };

  const markReady = useMutation({
    mutationFn: () => api.markBatchReady(batchId),
    onSuccess: () => {
      invalidate();
      toast.success("Batch ready for sale");
    },
    onError: (err) =>
      toast.error((err as Error).message.replace(/^\d+:\s*/, "")),
  });

  const removeRecord = useMutation({
    mutationFn: (recordId: string) =>
      api.removeBatchRecord(batchId, recordId),
    onSuccess: () => {
      invalidate();
      toast.success("Record removed");
    },
    onError: (err) =>
      toast.error((err as Error).message.replace(/^\d+:\s*/, "")),
  });

  if (batch.isLoading)
    return <p className="text-black/50">Loading…</p>;
  if (batch.isError)
    return <p className="text-red-600">{(batch.error as Error).message}</p>;

  const b = batch.data!;
  const s = b.summary;
  const editable = b.status === "DRAFT" || b.status === "READY_FOR_SALE";

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/cooperatives/${id}/batches`}
          className="text-sm text-emerald-700 hover:underline"
        >
          ← Batches
        </Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{b.name}</h1>
            <p className="mt-0.5 font-mono text-xs text-black/45">
              {b.batchNumber} · {b.crop}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={b.status} />
            {b.status === "DRAFT" ? (
              <Button
                onClick={() => markReady.mutate()}
                disabled={markReady.isPending}
              >
                Mark ready for sale
              </Button>
            ) : null}
            {b.status === "READY_FOR_SALE" ? (
              <Button onClick={() => setInvoiceOpen(true)}>
                Generate invoice
              </Button>
            ) : null}
            {b.invoice ? (
              <Link href={`/cooperatives/${id}/invoices/${b.invoice.id}`}>
                <Button variant="outline">
                  View invoice {b.invoice.invoiceNumber}
                </Button>
              </Link>
            ) : null}
            {b.settlement ? (
              <Link href={`/settlements/${b.settlement.id}`}>
                <Button variant="outline">View settlement</Button>
              </Link>
            ) : null}
          </div>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Total farmers" value={s.totalFarmers} icon="👥" />
        <StatCard label="Produce records" value={s.totalRecords} icon="📦" />
        <StatCard
          label="Total quantity"
          value={s.totalQuantity}
          format={(n) => formatUnit(n, s.unit ?? "")}
          icon="⚖️"
        />
        <StatCard
          label="Average grade"
          value={0}
          format={() => s.averageGrade ?? "—"}
          icon="🏅"
        />
        <StatCard
          label="Estimated value"
          value={s.estimatedValueKobo}
          format={(n) => formatNaira(Math.round(n))}
          accent
          icon="₦"
        />
      </div>

      {/* Produce table */}
      <Card>
        <CardHeader
          title="Produce in this batch"
          subtitle={
            editable
              ? "Records are locked while in the batch — remove to edit"
              : "Read-only"
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-black/8 text-left text-xs uppercase tracking-wide text-black/45">
                <th className="px-5 py-2.5 font-medium">Farmer</th>
                <th className="px-5 py-2.5 font-medium">Grade</th>
                <th className="px-5 py-2.5 text-right font-medium">Quantity</th>
                <th className="px-5 py-2.5 text-right font-medium">Value</th>
                {editable ? (
                  <th className="px-5 py-2.5 text-right font-medium" />
                ) : null}
              </tr>
            </thead>
            <tbody>
              {b.produceRecords.map((r) => (
                <tr key={r.id} className="border-b border-black/5">
                  <td className="px-5 py-3 font-medium">
                    {r.farmer?.name ?? "—"}
                  </td>
                  <td className="px-5 py-3">{r.grade}</td>
                  <td className="px-5 py-3 text-right tabular-nums">
                    {formatQuantity(r.quantity, r.unit)}
                  </td>
                  <td className="px-5 py-3 text-right tabular-nums">
                    {formatNaira(r.estimatedValueKobo)}
                  </td>
                  {editable ? (
                    <td className="px-5 py-3 text-right">
                      <button
                        onClick={() => removeRecord.mutate(r.id)}
                        className="text-sm text-red-600 hover:underline"
                      >
                        Remove
                      </button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Farmer contributions */}
        <Card>
          <CardHeader title="Farmer contributions" />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-black/8 text-left text-xs uppercase tracking-wide text-black/45">
                  <th className="px-5 py-2.5 font-medium">Farmer</th>
                  <th className="px-5 py-2.5 text-right font-medium">Records</th>
                  <th className="px-5 py-2.5 text-right font-medium">Quantity</th>
                  <th className="px-5 py-2.5 text-right font-medium">Value</th>
                </tr>
              </thead>
              <tbody>
                {s.farmerContributions.map((f) => (
                  <tr key={f.farmerId} className="border-b border-black/5">
                    <td className="px-5 py-3 font-medium">{f.farmerName}</td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {f.records}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {formatUnit(f.quantity, s.unit ?? "")}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {formatNaira(f.valueKobo)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Grade distribution / quantity breakdown */}
        <Card>
          <CardHeader
            title="Grade distribution"
            subtitle="Quantity breakdown by grade"
          />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-black/8 text-left text-xs uppercase tracking-wide text-black/45">
                  <th className="px-5 py-2.5 font-medium">Grade</th>
                  <th className="px-5 py-2.5 text-right font-medium">Records</th>
                  <th className="px-5 py-2.5 text-right font-medium">Quantity</th>
                  <th className="px-5 py-2.5 text-right font-medium">Value</th>
                </tr>
              </thead>
              <tbody>
                {s.gradeDistribution.map((g) => (
                  <tr key={g.grade} className="border-b border-black/5">
                    <td className="px-5 py-3 font-medium">Grade {g.grade}</td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {g.records}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {formatUnit(g.quantity, s.unit ?? "")}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {formatNaira(g.valueKobo)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Activity history */}
      <Card>
        <CardHeader title="Activity history" />
        <ul className="divide-y divide-black/5">
          {b.activities.map((a) => (
            <li
              key={a.id}
              className="flex items-center justify-between px-5 py-2.5 text-sm"
            >
              <span className="text-black/70">{a.message}</span>
              <span className="text-xs text-black/40">
                {new Date(a.createdAt).toLocaleString("en-GB")}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <GenerateInvoiceModal
        open={invoiceOpen}
        onClose={() => setInvoiceOpen(false)}
        coopId={id}
        batchId={batchId}
        totalQuantity={s.totalQuantity}
        unit={s.unit ?? ""}
        buyers={buyers.data ?? []}
        onDone={(invoiceId) => {
          invalidate();
          router.push(`/cooperatives/${id}/invoices/${invoiceId}`);
        }}
      />
    </div>
  );
}

function GenerateInvoiceModal({
  open,
  onClose,
  coopId,
  batchId,
  totalQuantity,
  unit,
  buyers,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  coopId: string;
  batchId: string;
  totalQuantity: number;
  unit: string;
  buyers: { id: string; companyName: string }[];
  onDone: (invoiceId: string) => void;
}) {
  const toast = useToast();
  const [buyerId, setBuyerId] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [discount, setDiscount] = useState("");
  const [transport, setTransport] = useState("");
  const [other, setOther] = useState("");
  const [dueInDays, setDueInDays] = useState("14");

  const num = (v: string) => (v ? parseFloat(v) || 0 : 0);
  const preview = useMemo(() => {
    const subtotal = totalQuantity * num(unitPrice);
    const grand = subtotal - num(discount) + num(transport) + num(other);
    return { subtotal, grand };
  }, [totalQuantity, unitPrice, discount, transport, other]);

  const generate = useMutation({
    mutationFn: () =>
      api.generateInvoice(batchId, {
        buyerId,
        unitPriceNaira: num(unitPrice),
        discountNaira: num(discount) || undefined,
        transportNaira: num(transport) || undefined,
        otherChargesNaira: num(other) || undefined,
        dueInDays: parseInt(dueInDays) || 14,
      }),
    onSuccess: (inv) => {
      toast.success(`Invoice ${inv.invoiceNumber} generated`);
      onDone(inv.id);
    },
    onError: (err) =>
      toast.error((err as Error).message.replace(/^\d+:\s*/, "")),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Generate invoice"
      subtitle={`${totalQuantity.toLocaleString("en-US")} ${unit.toLowerCase()} to sell`}
    >
      {buyers.length === 0 ? (
        <div className="space-y-3">
          <p className="text-sm text-black/55">
            Add a buyer first, then generate the invoice.
          </p>
          <Link href={`/cooperatives/${coopId}/buyers`}>
            <Button>Go to buyers</Button>
          </Link>
        </div>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            generate.mutate();
          }}
        >
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-black/70">Buyer</span>
            <select
              className={selectClass}
              value={buyerId}
              onChange={(e) => setBuyerId(e.target.value)}
              required
            >
              <option value="">Select buyer…</option>
              {buyers.map((buyer) => (
                <option key={buyer.id} value={buyer.id}>
                  {buyer.companyName}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label={`Unit price (₦ / ${unit.toLowerCase()})`}
              type="number"
              step="0.01"
              min="0"
              value={unitPrice}
              onChange={(e) => setUnitPrice(e.target.value)}
              required
            />
            <Input
              label="Due in (days)"
              type="number"
              min="0"
              value={dueInDays}
              onChange={(e) => setDueInDays(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Discount (₦)"
              type="number"
              step="0.01"
              min="0"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
            />
            <Input
              label="Transport (₦)"
              type="number"
              step="0.01"
              min="0"
              value={transport}
              onChange={(e) => setTransport(e.target.value)}
            />
            <Input
              label="Other (₦)"
              type="number"
              step="0.01"
              min="0"
              value={other}
              onChange={(e) => setOther(e.target.value)}
            />
          </div>

          <div className="rounded-lg bg-black/[0.03] px-4 py-3 text-sm">
            <div className="flex justify-between">
              <span className="text-black/55">Subtotal</span>
              <span className="tabular-nums">
                ₦{preview.subtotal.toLocaleString("en-US")}
              </span>
            </div>
            <div className="mt-1 flex justify-between font-semibold text-[#14241a]">
              <span>Grand total</span>
              <span className="tabular-nums">
                ₦{preview.grand.toLocaleString("en-US")}
              </span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!buyerId || num(unitPrice) <= 0 || generate.isPending}
            >
              {generate.isPending ? "Generating…" : "Generate invoice"}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

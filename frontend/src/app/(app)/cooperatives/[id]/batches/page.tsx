"use client";

import { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Button, Card, CardHeader, Input, StatusBadge } from "@/components/ui";
import { Modal } from "@/components/modal";
import { CoopHeader } from "@/components/coop-header";
import { useToast } from "@/components/toast";
import { formatNaira, formatQuantity } from "@/lib/format";

export default function BatchesPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();

  const batches = useQuery({
    queryKey: ["batches", id],
    queryFn: () => api.listBatches(id),
  });
  // Available produce for batch composition.
  const available = useQuery({
    queryKey: ["produce", id, { status: "AVAILABLE" }],
    queryFn: () => api.listProduce(id, { status: "AVAILABLE" }),
  });

  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const availableRecords = available.data ?? [];

  // Enforce single crop+unit: once a record is picked, only matching ones stay
  // selectable.
  const anchor = useMemo(() => {
    const first = (available.data ?? []).find((r) => selected.has(r.id));
    return first ? { crop: first.crop, unit: first.unit } : null;
  }, [available.data, selected]);

  const toggle = (recordId: string) => {
    const next = new Set(selected);
    if (next.has(recordId)) next.delete(recordId);
    else next.add(recordId);
    setSelected(next);
  };

  const create = useMutation({
    mutationFn: () => api.createBatch(id, name.trim(), [...selected]),
    onSuccess: (batch) => {
      setOpen(false);
      setName("");
      setSelected(new Set());
      qc.invalidateQueries({ queryKey: ["batches", id] });
      qc.invalidateQueries({ queryKey: ["produce", id] });
      toast.success(`Batch ${batch.batchNumber} created`);
      router.push(`/cooperatives/${id}/batches/${batch.id}`);
    },
    onError: (err) =>
      toast.error((err as Error).message.replace(/^\d+:\s*/, "")),
  });

  const list = batches.data ?? [];

  return (
    <div className="space-y-6">
      <CoopHeader coopId={id} />

      <Card>
        <CardHeader
          title="Batches"
          subtitle="Produce grouped for sale to one buyer"
          action={
            <Button
              onClick={() => {
                setSelected(new Set());
                setName("");
                setOpen(true);
              }}
            >
              + New batch
            </Button>
          }
        />
        {batches.isLoading ? (
          <p className="px-5 py-6 text-sm text-black/50">Loading…</p>
        ) : list.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm text-black/50">No batches yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-black/8 text-left text-xs uppercase tracking-wide text-black/45">
                  <th className="px-5 py-2.5 font-medium">Batch</th>
                  <th className="px-5 py-2.5 font-medium">Crop</th>
                  <th className="px-5 py-2.5 text-right font-medium">Farmers</th>
                  <th className="px-5 py-2.5 text-right font-medium">Quantity</th>
                  <th className="px-5 py-2.5 text-right font-medium">
                    Est. value
                  </th>
                  <th className="px-5 py-2.5 font-medium">Buyer</th>
                  <th className="px-5 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {list.map((b) => (
                  <tr
                    key={b.id}
                    className="cursor-pointer border-b border-black/5 hover:bg-black/2"
                    onClick={() =>
                      router.push(`/cooperatives/${id}/batches/${b.id}`)
                    }
                  >
                    <td className="px-5 py-3">
                      <div className="font-medium">{b.name}</div>
                      <div className="font-mono text-xs text-black/45">
                        {b.batchNumber}
                      </div>
                    </td>
                    <td className="px-5 py-3">{b.crop}</td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {b.summary.totalFarmers}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {b.summary.unit
                        ? formatQuantity(
                            Math.round(b.summary.totalQuantity * 100),
                            b.summary.unit,
                          )
                        : "—"}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {formatNaira(b.summary.estimatedValueKobo)}
                    </td>
                    <td className="px-5 py-3 text-black/60">
                      {b.buyer?.companyName ?? "—"}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={b.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New batch"
        subtitle="Select available produce of one crop & unit"
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
        >
          <Input
            label="Batch name"
            placeholder="e.g. Maize — March lot"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <div>
            <span className="mb-1 block text-sm font-medium text-black/70">
              Produce records
            </span>
            {availableRecords.length === 0 ? (
              <p className="rounded-lg border border-black/8 px-3 py-4 text-sm text-black/45">
                No available produce. Log produce first.
              </p>
            ) : (
              <div className="max-h-64 overflow-auto rounded-lg border border-black/8">
                {availableRecords.map((r) => {
                  const disabled =
                    anchor != null &&
                    !selected.has(r.id) &&
                    (r.crop !== anchor.crop || r.unit !== anchor.unit);
                  return (
                    <label
                      key={r.id}
                      className={`flex items-center gap-3 border-b border-black/5 px-3 py-2 text-sm last:border-0 ${
                        disabled ? "opacity-40" : "cursor-pointer hover:bg-black/2"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selected.has(r.id)}
                        disabled={disabled}
                        onChange={() => toggle(r.id)}
                      />
                      <span className="flex-1">
                        {r.farmer?.name} · {r.crop}
                        {r.variety ? ` (${r.variety})` : ""} · {r.grade}
                      </span>
                      <span className="tabular-nums text-black/55">
                        {formatQuantity(r.quantity, r.unit)}
                      </span>
                      <span className="tabular-nums text-black/45">
                        {formatNaira(r.estimatedValueKobo)}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
            {anchor ? (
              <p className="mt-1 text-xs text-black/45">
                Locked to {anchor.crop} · {anchor.unit} for this batch.
              </p>
            ) : null}
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-sm text-black/55">
              {selected.size} selected
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  selected.size === 0 ||
                  name.trim().length < 2 ||
                  create.isPending
                }
              >
                {create.isPending ? "Creating…" : "Create batch"}
              </Button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}

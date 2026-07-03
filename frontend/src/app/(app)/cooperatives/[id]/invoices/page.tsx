"use client";

import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardHeader, StatusBadge } from "@/components/ui";
import { CoopHeader } from "@/components/coop-header";
import { formatNaira } from "@/lib/format";

export default function InvoicesPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const invoices = useQuery({
    queryKey: ["invoices", id],
    queryFn: () => api.listInvoices(id),
  });

  const list = invoices.data ?? [];

  return (
    <div className="space-y-6">
      <CoopHeader coopId={id} />

      <Card>
        <CardHeader
          title="Invoices"
          subtitle="Generated from batches — paid invoices auto-settle to farmers"
        />
        {invoices.isLoading ? (
          <p className="px-5 py-6 text-sm text-black/50">Loading…</p>
        ) : list.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm text-black/50">
              No invoices yet. Generate one from a batch.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-black/8 text-left text-xs uppercase tracking-wide text-black/45">
                  <th className="px-5 py-2.5 font-medium">Invoice</th>
                  <th className="px-5 py-2.5 font-medium">Buyer</th>
                  <th className="px-5 py-2.5 font-medium">Batch</th>
                  <th className="px-5 py-2.5 font-medium">Due</th>
                  <th className="px-5 py-2.5 text-right font-medium">Total</th>
                  <th className="px-5 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {list.map((inv) => (
                  <tr
                    key={inv.id}
                    className="cursor-pointer border-b border-black/5 hover:bg-black/2"
                    onClick={() =>
                      router.push(`/cooperatives/${id}/invoices/${inv.id}`)
                    }
                  >
                    <td className="px-5 py-3 font-mono text-xs">
                      {inv.invoiceNumber}
                    </td>
                    <td className="px-5 py-3 font-medium">
                      {inv.buyer?.companyName ?? "—"}
                    </td>
                    <td className="px-5 py-3 text-black/60">
                      {inv.batch?.batchNumber ?? "—"}
                    </td>
                    <td className="px-5 py-3 text-black/60">
                      {inv.dueDate.slice(0, 10)}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {formatNaira(inv.grandTotalKobo)}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={inv.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Button, Card, CardHeader, StatusBadge } from "@/components/ui";
import { useToast } from "@/components/toast";
import { formatNaira } from "@/lib/format";

export default function InvoiceDetailPage() {
  const { id, invoiceId } = useParams<{ id: string; invoiceId: string }>();
  const qc = useQueryClient();
  const toast = useToast();

  const invoice = useQuery({
    queryKey: ["invoice", invoiceId],
    queryFn: () => api.getInvoice(invoiceId),
    // Poll while awaiting payment so the status flips to Paid live.
    refetchInterval: (q) =>
      q.state.data && ["PAID", "CANCELLED"].includes(q.state.data.status)
        ? false
        : 4000,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["invoice", invoiceId] });
    qc.invalidateQueries({ queryKey: ["invoices", id] });
  };

  const send = useMutation({
    mutationFn: () => api.sendInvoice(invoiceId),
    onSuccess: () => {
      invalidate();
      toast.success("Invoice sent — awaiting payment");
    },
    onError: (err) =>
      toast.error((err as Error).message.replace(/^\d+:\s*/, "")),
  });

  const cancel = useMutation({
    mutationFn: () => api.cancelInvoice(invoiceId),
    onSuccess: () => {
      invalidate();
      toast.success("Invoice cancelled");
    },
    onError: (err) =>
      toast.error((err as Error).message.replace(/^\d+:\s*/, "")),
  });

  const downloadPdf = useMutation({
    mutationFn: () =>
      api.downloadInvoicePdf(
        invoiceId,
        invoice.data?.invoiceNumber ?? "invoice",
      ),
    onError: (err) =>
      toast.error((err as Error).message.replace(/^\d+:\s*/, "")),
  });

  if (invoice.isLoading) return <p className="text-black/50">Loading…</p>;
  if (invoice.isError)
    return <p className="text-red-600">{(invoice.error as Error).message}</p>;

  const inv = invoice.data!;

  const row = (label: string, value: string, bold = false) => (
    <div
      className={`flex justify-between ${
        bold ? "font-semibold text-[#14241a]" : "text-black/60"
      }`}
    >
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/cooperatives/${id}/invoices`}
          className="text-sm text-emerald-700 hover:underline"
        >
          ← Invoices
        </Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">
              {inv.invoiceNumber}
            </h1>
            <StatusBadge status={inv.status} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => downloadPdf.mutate()}
              disabled={downloadPdf.isPending}
            >
              {downloadPdf.isPending ? "Preparing…" : "Download PDF"}
            </Button>
            {inv.status === "DRAFT" ? (
              <Button onClick={() => send.mutate()} disabled={send.isPending}>
                Send invoice
              </Button>
            ) : null}
            {inv.status !== "PAID" && inv.status !== "CANCELLED" ? (
              <Button
                variant="outline"
                onClick={() => cancel.mutate()}
                disabled={cancel.isPending}
              >
                Cancel
              </Button>
            ) : null}
            {inv.settlement ? (
              <Link href={`/settlements/${inv.settlement.id}`}>
                <Button variant="outline">View settlement</Button>
              </Link>
            ) : null}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Invoice body */}
        <Card className="lg:col-span-2">
          <CardHeader
            title="Invoice"
            subtitle={`Issued ${inv.issueDate.slice(0, 10)} · Due ${inv.dueDate.slice(0, 10)}`}
          />
          <div className="space-y-5 px-5 py-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-black/40">
                  From
                </p>
                <p className="mt-1 font-medium">
                  {inv.cooperative?.name ?? "—"}
                </p>
                <p className="text-black/55">
                  {[inv.cooperative?.lga, inv.cooperative?.state]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-black/40">
                  Bill to
                </p>
                <p className="mt-1 font-medium">{inv.buyer?.companyName}</p>
                <p className="text-black/55">{inv.buyer?.contactPerson}</p>
                <p className="text-black/55">{inv.buyer?.phone}</p>
                <p className="wrap-break-word text-black/55">
                  {inv.buyer?.email}
                </p>
                <p className="wrap-break-word text-black/55">
                  {inv.buyer?.address}
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-black/8 px-4 py-3 text-sm">
              <div className="flex justify-between text-black/60">
                <span>
                  {inv.batch?.batchNumber} · unit price{" "}
                  {formatNaira(inv.unitPriceKobo)}
                </span>
                <span className="tabular-nums">
                  {formatNaira(inv.subtotalKobo)}
                </span>
              </div>
            </div>

            <div className="space-y-1 text-sm">
              {row("Subtotal", formatNaira(inv.subtotalKobo))}
              {inv.discountKobo > 0
                ? row("Discount", `- ${formatNaira(inv.discountKobo)}`)
                : null}
              {inv.transportKobo > 0
                ? row("Transport", formatNaira(inv.transportKobo))
                : null}
              {inv.otherChargesKobo > 0
                ? row("Other charges", formatNaira(inv.otherChargesKobo))
                : null}
              <div className="my-2 border-t border-black/8" />
              {row("Grand total", formatNaira(inv.grandTotalKobo), true)}
            </div>
          </div>
        </Card>

        {/* Payment panel */}
        <Card>
          <CardHeader title="Payment" />
          <div className="space-y-4 px-5 py-4 text-sm">
            <p className="text-black/60">{inv.paymentInstructions}</p>
            <div className="rounded-lg bg-black/[0.03] px-4 py-3">
              <p className="text-xs font-medium uppercase tracking-wide text-black/40">
                Nomba virtual account
              </p>
              <p className="mt-1 font-mono text-lg font-semibold text-[#14241a]">
                {inv.vaAccountNumber ?? "—"}
              </p>
              <p className="text-xs text-black/45">{inv.vaBankName ?? ""}</p>
            </div>

            {inv.status === "SENT" || inv.status === "OVERDUE" ? (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">
                Awaiting payment. Funds paid to this account auto-settle to
                farmers on receipt.
              </p>
            ) : null}

            {inv.status === "PAID" ? (
              <p className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-800">
                Paid — proceeds settled to farmers.
              </p>
            ) : null}
          </div>
        </Card>
      </div>
    </div>
  );
}

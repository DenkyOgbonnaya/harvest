"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Button, Card, CardHeader, Input } from "@/components/ui";
import { Modal } from "@/components/modal";
import { CoopHeader } from "@/components/coop-header";
import { useToast } from "@/components/toast";
import type { Buyer } from "@/lib/types";

export default function BuyersPage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const toast = useToast();

  const buyers = useQuery({
    queryKey: ["buyers", id],
    queryFn: () => api.listBuyers(id),
  });

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Buyer | null>(null);
  const [form, setForm] = useState({
    companyName: "",
    contactPerson: "",
    phone: "",
    email: "",
    address: "",
  });

  const reset = () => {
    setForm({
      companyName: "",
      contactPerson: "",
      phone: "",
      email: "",
      address: "",
    });
    setEditing(null);
  };

  const openCreate = () => {
    reset();
    setOpen(true);
  };
  const openEdit = (b: Buyer) => {
    setEditing(b);
    setForm({
      companyName: b.companyName,
      contactPerson: b.contactPerson ?? "",
      phone: b.phone ?? "",
      email: b.email ?? "",
      address: b.address ?? "",
    });
    setOpen(true);
  };

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        companyName: form.companyName.trim(),
        contactPerson: form.contactPerson.trim() || undefined,
        phone: form.phone.trim() || undefined,
        email: form.email.trim() || undefined,
        address: form.address.trim() || undefined,
      };
      return editing
        ? api.updateBuyer(editing.id, payload)
        : api.createBuyer(id, payload);
    },
    onSuccess: () => {
      setOpen(false);
      reset();
      qc.invalidateQueries({ queryKey: ["buyers", id] });
      toast.success(editing ? "Buyer updated" : "Buyer added");
    },
    onError: (err) =>
      toast.error((err as Error).message.replace(/^\d+:\s*/, "")),
  });

  const remove = useMutation({
    mutationFn: (buyerId: string) => api.deleteBuyer(buyerId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["buyers", id] });
      toast.success("Buyer removed");
    },
    onError: (err) =>
      toast.error((err as Error).message.replace(/^\d+:\s*/, "")),
  });

  const list = buyers.data ?? [];

  return (
    <div className="space-y-6">
      <CoopHeader coopId={id} />

      <Card>
        <CardHeader
          title="Buyers"
          subtitle="Companies that purchase your batches"
          action={<Button onClick={openCreate}>+ Add buyer</Button>}
        />
        {buyers.isLoading ? (
          <p className="px-5 py-6 text-sm text-black/50">Loading…</p>
        ) : list.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm text-black/50">No buyers yet.</p>
            <Button className="mt-3" onClick={openCreate}>
              + Add your first buyer
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-black/8 text-left text-xs uppercase tracking-wide text-black/45">
                  <th className="px-5 py-2.5 font-medium">Company</th>
                  <th className="px-5 py-2.5 font-medium">Contact</th>
                  <th className="px-5 py-2.5 font-medium">Phone</th>
                  <th className="px-5 py-2.5 font-medium">Email</th>
                  <th className="px-5 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {list.map((b) => (
                  <tr key={b.id} className="border-b border-black/5">
                    <td className="px-5 py-3 font-medium">{b.companyName}</td>
                    <td className="px-5 py-3 text-black/60">
                      {b.contactPerson || "—"}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-black/55">
                      {b.phone || "—"}
                    </td>
                    <td className="px-5 py-3 text-black/60">{b.email || "—"}</td>
                    <td className="px-5 py-3 text-right">
                      <button
                        onClick={() => openEdit(b)}
                        className="text-sm text-emerald-700 hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => remove.mutate(b.id)}
                        className="ml-3 text-sm text-red-600 hover:underline"
                      >
                        Delete
                      </button>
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
        title={editing ? "Edit buyer" : "Add buyer"}
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <Input
            label="Company name"
            value={form.companyName}
            onChange={(e) => setForm({ ...form, companyName: e.target.value })}
            required
          />
          <Input
            label="Contact person"
            value={form.contactPerson}
            onChange={(e) =>
              setForm({ ...form, contactPerson: e.target.value })
            }
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
            <Input
              label="Email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <Input
            label="Address"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Saving…" : editing ? "Save" : "Add buyer"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

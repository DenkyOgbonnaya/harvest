"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { NIGERIA_LGAS, NIGERIA_STATES } from "@/lib/nigeria";
import { Button, Card, CardHeader, Input } from "@/components/ui";

const selectClass =
  "w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20";

export default function NewCooperative() {
  const router = useRouter();
  const qc = useQueryClient();
  const { user } = useAuth();

  const [name, setName] = useState("");
  const [cacNumber, setCacNumber] = useState("");
  const [state, setState] = useState("");
  const [lga, setLga] = useState("");

  const valid =
    name.trim().length >= 2 && state !== "" && lga.trim().length >= 2;

  const create = useMutation({
    mutationFn: () =>
      api.createCooperative({
        name: name.trim(),
        cacNumber: cacNumber.trim() || undefined,
        state,
        lga: lga.trim(),
        // The signed-in account is the cooperative's contact.
        contactPerson: user?.name ?? "",
        contactPhone: user?.phone ?? "",
        contactEmail: user?.email ?? "",
      }),
    onSuccess: (coop) => {
      qc.invalidateQueries({ queryKey: ["cooperatives"] });
      router.push(`/cooperatives/${coop.id}`);
    },
  });

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          href="/dashboard"
          className="text-sm text-emerald-700 hover:underline"
        >
          ← All cooperatives
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">
          Register another cooperative
        </h1>
        <p className="mt-1 text-black/55">
          A dedicated Nomba pool account is provisioned automatically. You
          ({user?.name}) will be the contact.
        </p>
      </div>

      <Card>
        <CardHeader title="Cooperative details" />
        <form
          className="space-y-4 px-5 py-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) create.mutate();
          }}
        >
          <Input
            label="Cooperative name"
            placeholder="e.g. Benue Cassava Union"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="CAC / registration number (optional)"
              placeholder="e.g. RC-1234567"
              value={cacNumber}
              onChange={(e) => setCacNumber(e.target.value)}
            />
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-black/70">State</span>
              <select
                value={state}
                onChange={(e) => {
                  setState(e.target.value);
                  setLga(""); // reset LGA when the state changes
                }}
                className={selectClass}
              >
                <option value="">Select state…</option>
                {NIGERIA_STATES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-black/70">
              LGA (Local Government Area)
            </span>
            <select
              value={lga}
              onChange={(e) => setLga(e.target.value)}
              disabled={!state}
              className={`${selectClass} disabled:cursor-not-allowed disabled:bg-black/3 disabled:text-black/40`}
            >
              <option value="">
                {state ? "Select LGA…" : "Select a state first"}
              </option>
              {(NIGERIA_LGAS[state] ?? []).map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </label>

          {create.isError ? (
            <p className="text-sm text-red-600">
              {(create.error as Error).message}
            </p>
          ) : null}

          <div className="flex items-center gap-3 pt-1">
            <Button type="submit" disabled={!valid || create.isPending}>
              {create.isPending
                ? "Registering…"
                : "Register & provision account"}
            </Button>
            <Link
              href="/dashboard"
              className="text-sm text-black/50 hover:text-black"
            >
              Cancel
            </Link>
          </div>
        </form>
      </Card>
    </div>
  );
}

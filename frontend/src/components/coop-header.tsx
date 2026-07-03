"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { CoopTabs } from "./coop-tabs";

/** Back-link + cooperative name + section tabs, shared by all coop sub-pages. */
export function CoopHeader({ coopId }: { coopId: string }) {
  const coop = useQuery({
    queryKey: ["cooperative", coopId],
    queryFn: () => api.getCooperative(coopId),
  });

  return (
    <div className="space-y-3">
      <div>
        <Link
          href="/dashboard"
          className="text-sm text-emerald-700 hover:underline"
        >
          ← Cooperatives
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">
          {coop.data?.name ?? "Cooperative"}
        </h1>
      </div>
      <CoopTabs coopId={coopId} />
    </div>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { label: "Overview", seg: "" },
  { label: "Produce", seg: "produce" },
  { label: "Batches", seg: "batches" },
  { label: "Buyers", seg: "buyers" },
  { label: "Invoices", seg: "invoices" },
];

/** Section navigation shown across a cooperative's pages. */
export function CoopTabs({ coopId }: { coopId: string }) {
  const pathname = usePathname();
  const base = `/cooperatives/${coopId}`;

  return (
    <nav className="flex gap-1 overflow-x-auto border-b border-black/8">
      {TABS.map((t) => {
        const href = t.seg ? `${base}/${t.seg}` : base;
        const active =
          t.seg === ""
            ? pathname === base
            : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={t.label}
            href={href}
            className={`whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm font-medium transition ${
              active
                ? "border-emerald-700 text-emerald-800"
                : "border-transparent text-black/55 hover:text-black/80"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

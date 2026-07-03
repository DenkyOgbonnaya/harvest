"use client";

import { ReactNode } from "react";
import { useCountUp } from "@/lib/use-count-up";

export function StatCard({
  label,
  value,
  format = (n) => Math.round(n).toLocaleString("en-US"),
  icon,
  sub,
  accent = false,
  delay = 0,
}: {
  label: string;
  value: number;
  format?: (n: number) => string;
  icon?: ReactNode;
  sub?: ReactNode;
  accent?: boolean;
  delay?: number;
}) {
  const animated = useCountUp(value);
  return (
    <div
      className="animate-rise min-w-0 rounded-2xl border border-black/8 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-black/45">
          {label}
        </span>
        {icon ? (
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-lg text-sm ${
              accent
                ? "bg-emerald-600/12 text-emerald-700"
                : "bg-black/[0.04] text-black/50"
            }`}
          >
            {icon}
          </span>
        ) : null}
      </div>
      <p
        title={format(value)}
        className={`mt-2 truncate text-xl font-bold tracking-tight tabular-nums ${
          accent ? "text-emerald-700" : "text-[#14241a]"
        }`}
      >
        {format(animated)}
      </p>
      {sub ? <p className="mt-0.5 text-xs text-black/45">{sub}</p> : null}
    </div>
  );
}

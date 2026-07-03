"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";

export default function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const router = useRouter();
  const { user, loading, logout } = useAuth();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-black/40">
        Loading…
      </div>
    );
  }

  return (
    <>
      <header className="border-b border-black/8 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3.5">
          <Link href="/dashboard" className="flex items-center gap-2">
            <span className="text-xl">🌾</span>
            <span className="text-lg font-semibold tracking-tight">Harvest</span>
            <span className="hidden text-sm text-black/45 sm:inline">
              cooperative payout rail
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-black/55 sm:inline">
              {user.name}
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-xs font-semibold text-emerald-800"
              title={user.email}
            >
              {user.name.slice(0, 2).toUpperCase()}
            </span>
            <button
              onClick={logout}
              className="rounded-lg border border-black/10 px-3 py-1.5 text-sm font-medium text-black/60 transition hover:bg-black/[0.03] hover:text-black"
            >
              Log out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-8">{children}</main>
    </>
  );
}

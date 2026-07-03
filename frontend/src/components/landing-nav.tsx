"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth";

const GREEN = "#2f7d43";

export function AuthNavButtons() {
  const { user, loading, logout } = useAuth();

  // reserve space to avoid layout shift while restoring the session
  if (loading) return <div className="h-9 w-36" />;

  if (user) {
    return (
      <div className="flex items-center gap-3">
        <button
          onClick={logout}
          className="text-sm font-medium text-black/55 hover:text-black"
        >
          Log out
        </button>
        <Link
          href="/dashboard"
          className="rounded-lg px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
          style={{ backgroundColor: GREEN }}
        >
          Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5 sm:gap-2">
      <Link
        href="/login"
        className="rounded-lg px-3 py-2 text-sm font-semibold text-black/70 transition hover:text-black sm:px-4"
      >
        Log in
      </Link>
      <Link
        href="/signup"
        className="rounded-lg px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
        style={{ backgroundColor: GREEN }}
      >
        Get started
      </Link>
    </div>
  );
}

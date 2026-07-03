import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "Harvest — Cooperative Payout Rail",
  description:
    "Auto-split a bulk buyer's single payment to every farmer the instant it settles.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">
        <Providers>
          <header className="border-b border-black/8 bg-white">
            <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3.5">
              <Link href="/" className="flex items-center gap-2">
                <span className="text-xl">🌾</span>
                <span className="text-lg font-semibold tracking-tight">
                  Harvest
                </span>
                <span className="hidden text-sm text-black/45 sm:inline">
                  cooperative payout rail
                </span>
              </Link>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                admin
              </span>
            </div>
          </header>
          <main className="mx-auto max-w-5xl px-5 py-8">{children}</main>
        </Providers>
      </body>
    </html>
  );
}

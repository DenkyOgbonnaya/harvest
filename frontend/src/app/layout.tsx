import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

// Serif italic accent — the "Intelligent Systems" look from the reference.
const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-serif",
  style: ["italic", "normal"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Harvest — Pay every farmer the moment the buyer pays",
  description:
    "A webhook-native settlement rail on Nomba that auto-splits a bulk buyer's single payment to every farmer in a cooperative the instant it settles — each with an SMS receipt, no smartphone needed.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${playfair.variable} h-full antialiased`}
    >
      <body className="min-h-full font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

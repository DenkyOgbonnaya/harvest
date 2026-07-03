import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // This app is the Turbopack root (avoids multi-lockfile ambiguity warning).
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;

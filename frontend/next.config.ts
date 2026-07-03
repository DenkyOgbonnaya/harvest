import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server bundle for Docker (.next/standalone/server.js).
  output: "standalone",
  // This app is the Turbopack root (avoids multi-lockfile ambiguity warning).
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;

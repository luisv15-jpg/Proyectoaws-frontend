import type { NextConfig } from "next";

// Modo demo (NEXT_PUBLIC_DEMO=1): exportación estática, sin backend, servida en una subruta.
const isDemo = process.env.NEXT_PUBLIC_DEMO === "1";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,  // ← Necesario para exportación estática
  },
  ...(isDemo && {
    output: "export",
    basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
    trailingSlash: true,
  }),
};
export default nextConfig;

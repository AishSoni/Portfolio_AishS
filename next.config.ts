import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from "next/constants";

const nextConfig: NextConfig = {
  agentRules: false,
  devIndicators: false,
  experimental: {
    agentUpgrade: false,
  },
  turbopack: {
    rules: {
      "*.glsl": { type: "text" },
    },
  },
};

export default async function configuration(phase: string) {
  const devMode = process.env.DEV_MODE ??
    (phase === PHASE_DEVELOPMENT_SERVER ? process.env.NEXT_PUBLIC_PORTFOLIO_DEV : undefined);
  const devEnabled = devMode === "1" || devMode?.toLowerCase() === "true";
  if (phase === PHASE_DEVELOPMENT_SERVER || phase === PHASE_PRODUCTION_BUILD) {
    const { build } = await import("velite");
    await build({ watch: phase === PHASE_DEVELOPMENT_SERVER });
  }
  return { ...nextConfig, env: { PORTFOLIO_DEV_ENABLED: devEnabled ? "1" : "0" } };
}

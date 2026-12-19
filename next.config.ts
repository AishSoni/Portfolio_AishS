import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from "next/constants";

const nextConfig: NextConfig = {
  agentRules: false,
  async headers() {
    // The standalone loader runs in an opaque-origin sandbox.
    return [{
      source: "/fonts/fraunces.woff2",
      headers: [{ key: "Access-Control-Allow-Origin", value: "*" }],
    }];
  },
  turbopack: {
    rules: {
      "*.glsl": { type: "text" },
    },
  },
};

export default async function configuration(phase: string) {
  if (phase === PHASE_DEVELOPMENT_SERVER || phase === PHASE_PRODUCTION_BUILD) {
    const { build } = await import("velite");
    await build({ watch: phase === PHASE_DEVELOPMENT_SERVER });
  }
  return nextConfig;
}

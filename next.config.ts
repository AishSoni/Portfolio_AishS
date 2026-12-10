import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  turbopack: {
    rules: {
      "*.glsl": { type: "text" },
    },
  },
};

export default nextConfig;

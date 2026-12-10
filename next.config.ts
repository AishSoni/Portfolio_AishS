import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.glsl": { type: "text" },
    },
  },
};

export default nextConfig;

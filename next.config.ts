import type { NextConfig } from "next";

// standalone: the build copies only the files the server needs, for the container image.
// /privacy picks the policy in effect per request from src/content/privacy, so the texts go along.
const nextConfig: NextConfig = {
  devIndicators: false,
  output: "standalone",
  outputFileTracingIncludes: {
    "/privacy": ["src/content/privacy/*.md"],
  },
};

export default nextConfig;

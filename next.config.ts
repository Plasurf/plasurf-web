import type { NextConfig } from "next";

// standalone: the build copies only the files the server needs, for the container image.
const nextConfig: NextConfig = { devIndicators: false, output: "standalone" };

export default nextConfig;

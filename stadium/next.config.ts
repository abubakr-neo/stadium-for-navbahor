import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The 3D canvas is heavy: StrictMode's double-mount in dev builds the whole stadium twice.
  reactStrictMode: false,
  serverExternalPackages: ["@electric-sql/pglite", "prisma-pglite", "pg"],
  transpilePackages: ["three"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;

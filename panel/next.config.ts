import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  // La app Android habla con /api/*; no hay nada que exportar estáticamente.
  reactStrictMode: true,
}

export default nextConfig

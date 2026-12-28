import { networkInterfaces } from "node:os"
import type { NextConfig } from "next"

function lanIPv4s(): string[] {
  const hosts: string[] = []
  for (const list of Object.values(networkInterfaces())) {
    for (const net of list ?? []) {
      if (net.family === "IPv4" && !net.internal) hosts.push(net.address)
    }
  }
  return hosts
}

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1", ...lanIPv4s()],
  experimental: {
    agentUpgrade: "security",
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
        ],
      },
    ]
  },
}

export default nextConfig

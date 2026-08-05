import type { NextConfig } from "next"

// Media lives on the public R2 bucket; the hostname is derived from the same
// env var the uploader writes to, with the production bucket as fallback.
const r2PublicUrl = process.env.R2_PUBLIC_URL || "https://pub-699441ce0cfb40449cc458823a3f1ed2.r2.dev"
const r2Host = new URL(r2PublicUrl).hostname

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
]

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Makes the bucket URL available to client components without a second env var.
  env: { NEXT_PUBLIC_R2_PUBLIC_URL: r2PublicUrl },
  images: {
    // Everything in the bucket is already client-converted WebP (full size +
    // 1000px thumbnail), so Vercel's optimiser would add cost without adding
    // value: optimised images are proxied through /_next/image, which burns
    // image transformations AND Vercel bandwidth. Unoptimised, the browser
    // fetches straight from R2 — free egress, zero Vercel usage.
    unoptimized: true,
    remotePatterns: [{ protocol: "https", hostname: r2Host, pathname: "/**" }],
  },
  turbopack: {
    root: process.cwd(),
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }]
  },
}

export default nextConfig

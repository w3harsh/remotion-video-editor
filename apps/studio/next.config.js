/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["postgres"],
  transpilePackages: [
    "@repo/video-runtime",
    "@repo/runtime-protocol",
    "@repo/ui-runtime",
    "@repo/shared-ui",
  ],
};

export default nextConfig;

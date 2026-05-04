/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: [
    "@repo/ui-runtime",
    "@repo/video-runtime",
    "@repo/runtime-protocol",
    "@repo/design-system",
  ],
};

export default nextConfig;

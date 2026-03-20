const isDev = process.env.NODE_ENV === "development"
const isPwaDisabled = isDev || process.env.PWA_DISABLED === "1" || process.env.PWA_DISABLED === "true"

const withPWA = require("next-pwa")({
  dest: "public",
  register: true,
  skipWaiting: true,
  disable: isPwaDisabled,
  buildExcludes: [/middleware-manifest\.json$/],
  swSrc: "src/service-worker.js",
})

const nextConfig = {
  reactStrictMode: true,
}

module.exports = withPWA(nextConfig)

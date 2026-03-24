const isStaticExport = process.env.STATIC_EXPORT === 'true'
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || ''

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true
  },
  trailingSlash: isStaticExport,
  output: isStaticExport ? 'export' : undefined
}

if (basePath) {
  nextConfig.basePath = basePath
}

module.exports = nextConfig

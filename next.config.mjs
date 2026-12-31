/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  experimental: {
    middlewareClientMaxBodySize: '30mb',
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'videos.pexels.com',
      },
      {
        protocol: 'https',
        hostname: 'images.pexels.com',
      },
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
      },
      {
        protocol: 'https',
        hostname: 'crazzzybackend-production.up.railway.app',
      },
    ],
  },
  async rewrites() {
    const backendOrigin =
      process.env.BACKEND_ORIGIN ||
      (process.env.NODE_ENV === 'production'
        ? 'https://crazzzybackend-production.up.railway.app'
        : 'http://localhost:3000')
    return [
      {
        source: '/api-proxy/:path*',
        destination: `${backendOrigin}/api/:path*`,
      },
      {
        source: '/backend-static/:path*',
        destination: `${backendOrigin}/:path*`,
      },
    ]
  },
}

export default nextConfig

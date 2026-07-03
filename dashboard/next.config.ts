/** @type {import('next').NextConfig} */
const nextConfig = {
  // Deshabilitar SSR para PWA offline
  experimental: {
    clientRouterFilter: true,
  },
  // Headers para mejorar caché
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-store, must-revalidate',
          },
        ],
      },
    ]
  },
}

export default nextConfig
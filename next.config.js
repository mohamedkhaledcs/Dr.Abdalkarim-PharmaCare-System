/** @type {import('next').NextConfig} */
const nextConfig = {
  i18n: {
    locales: ['ar'],
    defaultLocale: 'ar',
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'cdn.dawaagate.com',
      },
    ],
  },
  // Headers the browser can enforce for us: no sniffing a file into a script,
  // no framing the shop inside another page, no referrer leaking the order
  // number to wherever a link is clicked from.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains',
          },
        ],
      },
    ]
  },
}

module.exports = nextConfig

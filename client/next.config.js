/** @type {import('next').NextConfig} */
const serverUrl = process.env.BACKEND_URL || "http://localhost:8001";

const nextConfig = {
  output: "standalone",
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${serverUrl}/api/:path*`,
      },
      {
        source: "/uploads/:path*",
        destination: `${serverUrl}/uploads/:path*`,
      },
      {
        source: "/socket.io",
        destination: `${serverUrl}/socket.io`,
      },
      {
        source: "/socket.io/:path*",
        destination: `${serverUrl}/socket.io/:path*`,
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "http",
        hostname: "192.168.1.249",
        port: "8001",
      },
      {
        protocol: "http",
        hostname: "**",
      },
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },
};

module.exports = nextConfig;

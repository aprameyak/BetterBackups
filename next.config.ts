import type { NextConfig } from 'next';
import path from 'path';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Serverless function configuration
  experimental: {
    serverActions: {
      bodySizeLimit: '10gb', // For large file uploads
    },
  },
  // Configure Turbopack for Next.js 16+
  turbopack: {
    resolveAlias: {
      '@': path.resolve(__dirname),
      '@/lib': path.resolve(__dirname, 'lib'),
    },
  },
  // Keep webpack config for compatibility
  webpack: (config, { isServer }) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      '@': path.resolve(__dirname),
      '@/lib': path.resolve(__dirname, 'lib'),
    };
    
    if (isServer) {
      // For server-side, resolve .js to .ts
      config.resolve.extensions = ['.ts', '.tsx', '.js', '.jsx', '.json'];
    }
    
    return config;
  },
};

export default nextConfig;


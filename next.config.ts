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
  webpack: (config, { isServer }) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      '@': path.resolve(__dirname),
      '@/server': path.resolve(__dirname, 'server/src'),
    };
    
    if (isServer) {
      // For server-side, resolve .js to .ts
      config.resolve.extensions = ['.ts', '.tsx', '.js', '.jsx', '.json'];
    }
    
    return config;
  },
};

export default nextConfig;


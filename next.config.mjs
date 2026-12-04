import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js';

const nextConfig = (phase) => ({
  output: 'export',
  // Keep dev caches and source maps outside Netlify's static publish directory.
  distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next' : 'dist',
  images: { unoptimized: true },
  // The repository's engineering instructions are maintained by the owner.
  agentRules: false,
  experimental: { agentUpgrade: false },
});

export default nextConfig;

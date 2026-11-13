import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Paquets du monorepo publiés en ESM compilé : rien à transpiler, mais Next
  // doit les suivre pour le rechargement à chaud.
  transpilePackages: ['@runmon/api-client', '@runmon/contracts', '@runmon/ui'],
  poweredByHeader: false,
  typedRoutes: true,
};

export default nextConfig;

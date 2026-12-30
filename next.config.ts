import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  // Variantes AVIF/WebP pré-générées sur CloudFront : l'optimiseur d'images de Next n'est pas utilisé.
  images: {
    loader: "custom",
    loaderFile: "./src/core/utils/image-loader.ts",
  },
  // Binaire natif : ne pas embarquer sharp dans le bundle serveur.
  serverExternalPackages: ["sharp"],
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

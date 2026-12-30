import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  // Image Docker autonome (EC2 + Caddy) : seuls les fichiers nécessaires au serveur sont copiés.
  output: "standalone",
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

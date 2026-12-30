import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// Prisma 7 ne charge plus `.env` automatiquement. En production (Amplify), les variables
// sont déjà dans l'environnement ; en local, on charge `.env` s'il existe.
if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  // Optionnel pour `prisma generate` (aucune connexion) ; requis par migrate / db seed.
  datasource: { url: process.env.DATABASE_URL },
});

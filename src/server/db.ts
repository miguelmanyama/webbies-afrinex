import 'server-only';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Prisma } from '@/generated/prisma/client';
import { env } from '@/core/env';

/**
 * Singleton Prisma (adapter `pg`). En production, `DATABASE_URL` pointe sur l'instance RDS partagée avec
 * OneCollect (`sslmode=verify-full`, CA RDS via NODE_EXTRA_CA_CERTS) : pool limité à 5 connexions.
 */
const g = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: env.DATABASE_URL, max: 5 }),
  });
}

export const db: PrismaClient = g.prisma ?? createClient();
if (env.NODE_ENV !== 'production') g.prisma = db;

/** Client utilisable dans ou hors d'une transaction interactive. */
export type DbClient = PrismaClient | Prisma.TransactionClient;

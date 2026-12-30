/**
 * Comptes E2E idempotents, un par rôle : `npx tsx tests/e2e/seed-e2e.ts` (après `npm run db:seed`).
 * La 2FA de l'administrateur de test est remise à zéro à chaque passage : `auth.setup.ts` la reconfigure
 * par l'API réelle (US-012), ce qui teste aussi le parcours d'activation.
 * Ne jamais lancer contre la production (garde sur NODE_ENV et sur l'URL de la base).
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { generateId } from 'better-auth';
import { hashPassword } from 'better-auth/crypto';
import { PrismaClient } from '../../src/generated/prisma/client';
import { accounts, E2E_PASSWORD } from './fixtures';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL manquante');
if (process.env.NODE_ENV === 'production' || /rds\.amazonaws\.com/.test(url)) throw new Error('Seed E2E refusé hors environnement de test');

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

async function main() {
  const password = await hashPassword(E2E_PASSWORD);
  for (const { email, role } of Object.values(accounts)) {
    const user = await db.user.findUnique({ where: { email } });
    if (!user) {
      const id = generateId();
      await db.user.create({
        data: {
          id,
          email,
          name: `E2E ${role.toLowerCase()}`,
          emailVerified: true,
          role,
          twoFactorEnabled: false,
          accounts: { create: { id: generateId(), accountId: id, providerId: 'credential', password } },
        },
      });
    } else {
      await db.user.update({ where: { id: user.id }, data: { role, banned: false, twoFactorEnabled: false } });
      await db.account.updateMany({ where: { userId: user.id, providerId: 'credential' }, data: { password } });
      await db.twoFactor.deleteMany({ where: { userId: user.id } });
      await db.session.deleteMany({ where: { userId: user.id } });
    }
  }
  await db.rateLimit.deleteMany({}).catch(() => undefined);
  await db.rateLimitHit.deleteMany({}).catch(() => undefined); // verrous de connexion laissés par un run précédent
  console.log(`• Comptes E2E prêts : ${Object.values(accounts).map((a) => a.email).join(', ')}`);
}

main()
  .finally(() => db.$disconnect())
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });

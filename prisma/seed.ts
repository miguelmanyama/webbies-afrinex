/**
 * Seed idempotent : premier administrateur, thème Afrinex actif, sections par défaut,
 * 3 arguments et réglages du site. Relançable sans dupliquer les données.
 *
 *   npx prisma db seed
 *
 * N'importe pas `src/server/*` (protégé par `server-only`) : client Prisma local au script.
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { randomBytes } from 'node:crypto';
import { hashPassword } from 'better-auth/crypto';
import { PrismaClient, type Prisma } from '../src/generated/prisma/client';
import { defaultTheme } from '../src/config/theme/default-theme';
import { defaultChapters, site } from '../src/config/site';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variable d'environnement manquante pour le seed : ${name}`);
  return value;
}

/** Identifiant aléatoire (32 caractères alphanumériques, format de Better Auth). Pas d'import de better-auth : le seed est empaqueté par esbuild pour la production, qui perd ce réexport. */
const ALPHABET = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
function generateId(size = 32): string {
  const bytes = randomBytes(size * 2);
  let id = '';
  for (const b of bytes) {
    if (b < 248) id += ALPHABET[b % 62];
    if (id.length === size) break;
  }
  return id.length === size ? id : generateId(size);
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: required('DATABASE_URL') }) });

async function seedAdmin() {
  const email = required('SEED_ADMIN_EMAIL').toLowerCase();
  const password = required('SEED_ADMIN_PASSWORD');
  if (password.length < 12) throw new Error('SEED_ADMIN_PASSWORD : 12 caractères minimum');

  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`• Administrateur déjà présent : ${email}`);
    return;
  }
  const id = generateId();
  await db.user.create({
    data: {
      id,
      email,
      name: process.env.SEED_ADMIN_NAME ?? 'Administrateur Afrinex',
      emailVerified: true,
      role: 'ADMIN',
      // 2FA non configurée : le garde impose sa configuration à la 1re connexion (US-012).
      twoFactorEnabled: false,
      accounts: {
        create: { id: generateId(), accountId: id, providerId: 'credential', password: await hashPassword(password) },
      },
    },
  });
  console.log(`• Administrateur créé : ${email} (2FA à configurer à la première connexion)`);
}

async function seedTheme() {
  if (await db.theme.count()) return console.log('• Thème déjà présent');
  await db.theme.create({
    data: { name: 'Afrinex', tokens: defaultTheme as unknown as Prisma.InputJsonValue, status: 'PUBLISHED', isActive: true },
  });
  console.log('• Thème Afrinex actif créé');
}

/** Contenus initiaux ; les schémas zod par type de section (étapes 7 et 13) valideront ces formes. */
function defaultSections(): Array<{ kind: Prisma.SectionCreateInput['kind']; data: Prisma.InputJsonValue }> {
  const chapterTexts: Record<(typeof defaultChapters)[number], { title: string; paragraph: string }> = {
    Origine: {
      title: 'Né à Douala, *pensé pour le terrain.*',
      paragraph: 'Afrinex est né du quotidien des commerçants et des PME camerounaises.',
    },
    Vision: {
      title: 'Un outil numérique *pour chaque entreprise.*',
      paragraph: 'Vendre, gérer et grandir avec des outils simples, fiables et accessibles.',
    },
    Produits: {
      title: 'Des solutions *qui travaillent pour vous.*',
      paragraph: 'Caisse, stock, facturation et commandes réunis dans une même suite.',
    },
    Impact: {
      title: 'Des entreprises *qui changent d’échelle.*',
      paragraph: 'Ici et au-delà, nos clients gagnent du temps et de nouveaux marchés.',
    },
  };

  return [
    {
      kind: 'HERO',
      data: {
        eyebrow: 'Douala · Yaoundé · depuis 2021',
        title: 'Le Cameroun écrit *son futur numérique.*',
        subtitle: site.defaultDescription,
        ctaPrimary: { label: 'Découvrir nos produits', href: '#produits' },
        ctaSecondary: { label: 'Nous contacter', href: '#contact' },
        posterMediaId: null,
        videoMediaId: null,
      },
    },
    ...defaultChapters.map((label, index) => ({
      kind: 'CHAPTER' as const,
      data: { index: index + 1, label, ...chapterTexts[label], mediaId: null },
    })),
    { kind: 'PRODUCTS', data: { eyebrow: 'Produits', title: 'Nos *solutions*', intro: '' } },
    { kind: 'PROJECTS', data: { eyebrow: 'Projets', title: 'Ils nous ont *fait confiance*', intro: '' } },
    { kind: 'PARTNERS', data: { eyebrow: 'Partenaires', title: 'Nos *partenaires*' } },
    { kind: 'REASONS', data: { eyebrow: 'Pourquoi nous', title: 'Pourquoi *Afrinex*' } },
    {
      kind: 'CONTACT',
      data: {
        eyebrow: 'Contact',
        title: 'Parlons de *votre projet.*',
        intro: 'Un conseiller vous rappelle sous 24 h ouvrées.',
      },
    },
  ];
}

async function seedSections() {
  if (await db.section.count()) return console.log('• Sections déjà présentes');
  const sections = defaultSections();
  await db.section.createMany({
    data: sections.map((s, position) => ({ ...s, position, status: 'PUBLISHED' as const, visible: true })),
  });
  console.log(`• ${sections.length} sections par défaut créées`);
}

async function seedReasons() {
  if (await db.reason.count()) return console.log('• Arguments déjà présents');
  const reasons = [
    { icon: 'map-pin', title: 'Conçu au Cameroun', text: 'Des outils pensés pour les réalités locales : réseau, paiements, langues.' },
    { icon: 'headset', title: 'Un accompagnement humain', text: 'Une équipe joignable qui vous forme et vous suit au quotidien.' },
    { icon: 'shield-check', title: 'Fiable et sécurisé', text: 'Vos données sont protégées et sauvegardées en continu.' },
  ];
  await db.reason.createMany({ data: reasons.map((r, position) => ({ ...r, position, status: 'PUBLISHED' as const })) });
  console.log('• 3 arguments créés');
}

async function seedSettings() {
  // Valeurs provisoires, à remplacer dans le CMS (US-065) — coordonnées réelles non fournies.
  await db.siteSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      contactEmail: `contact@${site.domain}`,
      phone: '+237 6 00 00 00 00',
      whatsapp: null,
      address: 'Douala, Cameroun',
      seo: { title: site.defaultTitle, description: site.defaultDescription, ogImageId: null },
      notifyEmail: `contact@${site.domain}`,
    },
  });
  console.log('• Réglages du site présents');
}

async function main() {
  await seedAdmin();
  await seedTheme();
  await seedSections();
  await seedReasons();
  await seedSettings();
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());

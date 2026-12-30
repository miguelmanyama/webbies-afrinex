/**
 * Seed idempotent : premier administrateur, thème Afrinex actif, médiathèque initiale, récit complet
 * (sections, animations, scènes 3D), produits, projets, partenaires, arguments et réglages du site.
 *
 *   npx prisma db seed                      # base vide : crée tout ; sinon ne touche pas au contenu
 *   SEED_CONTENT=replace npx prisma db seed # remplace le contenu du site par celui du seed
 *
 * Les fichiers des médias sont déjà sur S3 (scripts/content/build-media.mjs) : le seed n'écrit
 * que les lignes `Media` décrites dans `seed-content/media.json`.
 * N'importe pas `src/server/*` (protégé par `server-only`) : client Prisma local au script.
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { randomBytes } from 'node:crypto';
import { hashPassword } from 'better-auth/crypto';
import { PrismaClient, type Prisma } from '../src/generated/prisma/client';
import { defaultTheme } from '../src/config/theme/default-theme';
import { site } from '../src/config/site';
import { productDataSchema, projectDataSchema, sectionSchemas } from '../src/features/site/schema';
import { sceneDataSchema } from '../src/features/site/three/schema';
import mediaManifest from './seed-content/media.json';
import * as content from './seed-content/content';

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
const replace = process.env.SEED_CONTENT === 'replace';

type ManifestEntry = {
  id: string;
  type: 'IMAGE' | 'VIDEO' | 'ICON' | 'ANIMATION' | 'MODEL3D';
  key: string;
  mime: string;
  bytes: number;
  width: number | null;
  height: number | null;
  durationMs: number | null;
  variants: Record<string, { key: string; bytes: number }>;
  posterKey: string | null;
  meta: { triangles: number; textures: number } | null;
  alt: string;
  name: string;
  createdAt: string;
};
const manifest = mediaManifest as Record<string, ManifestEntry>;

function mediaId(slug: string): string {
  const entry = manifest[slug];
  if (!entry) throw new Error(`Média du seed introuvable dans media.json : ${slug}`);
  return entry.id;
}

/** Remplace récursivement les références `{ $media: slug }` par l'identifiant du média. */
function resolveRefs<T>(value: T): T {
  if (Array.isArray(value)) return value.map(resolveRefs) as T;
  if (value && typeof value === 'object') {
    if ('$media' in value) return mediaId((value as { $media: string }).$media) as T;
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, resolveRefs(v)])) as T;
  }
  return value;
}

/** Même règle que `collectMediaRefs` (src/server/media/usage.ts) : usages qui bloquent la suppression. */
const MEDIA_FIELD = /(^|[a-z])(media|logo|poster|video|fallbackMedia|modelMedia|ogImage)Id$/i;
function mediaRefs(value: unknown, path = ''): Array<{ field: string; mediaId: string }> {
  if (Array.isArray(value)) return value.flatMap((v, i) => mediaRefs(v, path ? `${path}.${i}` : String(i)));
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, v]) => {
    const field = path ? `${path}.${key}` : key;
    if (MEDIA_FIELD.test(key) && typeof v === 'string' && v) return [{ field, mediaId: v }];
    if (/mediaIds$/i.test(key) && Array.isArray(v)) return v.filter((id): id is string => typeof id === 'string').map((id, i) => ({ field: `${field}.${i}`, mediaId: id }));
    return mediaRefs(v, field);
  });
}

async function seedAdmin(): Promise<string> {
  const email = required('SEED_ADMIN_EMAIL').toLowerCase();
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`• Administrateur déjà présent : ${email}`);
    return existing.id;
  }
  const password = required('SEED_ADMIN_PASSWORD');
  if (password.length < 12) throw new Error('SEED_ADMIN_PASSWORD : 12 caractères minimum');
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
  return id;
}

async function seedTheme() {
  if (await db.theme.count()) return console.log('• Thème déjà présent');
  await db.theme.create({
    data: { name: 'Afrinex', tokens: defaultTheme as unknown as Prisma.InputJsonValue, status: 'PUBLISHED', isActive: true },
  });
  console.log('• Thème Afrinex actif créé');
}

async function seedMedia(uploadedById: string) {
  const ids = Object.values(manifest).map((m) => m.id);
  const known = new Set((await db.media.findMany({ where: { id: { in: ids } }, select: { id: true } })).map((m) => m.id));
  const missing = Object.values(manifest).filter((m) => !known.has(m.id));
  if (missing.length) {
    await db.media.createMany({
      data: missing.map((m) => ({
        id: m.id,
        type: m.type,
        key: m.key,
        mime: m.mime,
        bytes: m.bytes,
        width: m.width,
        height: m.height,
        durationMs: m.durationMs,
        variants: m.variants,
        posterKey: m.posterKey,
        meta: m.meta ?? undefined,
        alt: m.alt,
        name: m.name,
        uploadedById,
        createdAt: new Date(m.createdAt),
      })),
    });
  }
  console.log(`• Médiathèque : ${missing.length} médias ajoutés, ${known.size} déjà présents`);
}

const CONTENT_ENTITIES = ['Section', 'Product', 'Project', 'Partner', 'Scene3D'];

async function clearContent(tx: Prisma.TransactionClient) {
  await tx.mediaUsage.deleteMany({ where: { entityType: { in: CONTENT_ENTITIES } } });
  await tx.section.deleteMany({}); // animations et scènes en cascade
  await tx.product.deleteMany({});
  await tx.project.deleteMany({});
  await tx.partner.deleteMany({});
  await tx.reason.deleteMany({});
}

async function seedContent() {
  if (!replace && (await db.section.count())) return console.log('• Contenu déjà présent (SEED_CONTENT=replace pour le remplacer)');

  // Validation par les schémas du site avant toute écriture : un contenu refusé n'efface rien.
  const sections = content.sections.map((s, position) => {
    const data = resolveRefs(s.data);
    const parsed = sectionSchemas[s.kind].safeParse(data);
    if (!parsed.success) throw new Error(`Section ${s.id} (${s.kind}) invalide : ${parsed.error.message}`);
    return { ...s, data: parsed.data as Prisma.InputJsonValue, position };
  });
  const products = content.products.map((p, position) => ({ id: p.id, position, data: productDataSchema.parse(resolveRefs(p.data)) }));
  const projects = content.projects.map((p, position) => ({ id: p.id, position, data: projectDataSchema.parse(p.data), fallbackMediaId: mediaId(p.fallback) }));
  const partners = content.partners.map((p, position) => ({ id: p.id, position, name: p.name, url: p.url, logoId: mediaId(p.logo) }));

  await db.$transaction(
    async (tx) => {
      if (replace) await clearContent(tx);
      const usages: Prisma.MediaUsageCreateManyInput[] = [];

      for (const s of sections) {
        await tx.section.create({ data: { id: s.id, kind: s.kind, position: s.position, data: s.data, status: 'PUBLISHED', visible: true } });
        usages.push(...mediaRefs(s.data).map((r) => ({ ...r, entityType: 'Section', entityId: s.id })));
        if (s.motion) {
          await tx.animationSetting.createMany({
            data: Object.entries(s.motion).map(([elementKey, { preset, ...params }]) => ({ sectionId: s.id, elementKey, preset, params, enabled: true })),
          });
        }
        if (s.scene) {
          const scene = sceneDataSchema.parse({
            modelMediaId: mediaId(s.scene.model),
            fallbackMediaId: mediaId(s.scene.fallback),
            lighting: content.sceneLighting[s.scene.key],
            cameras: content.sceneCameras[s.scene.key],
            followPointer: true,
            deviceTilt: true,
          });
          const created = await tx.scene3D.create({
            data: {
              sectionId: s.id,
              modelMediaId: scene.modelMediaId,
              fallbackMediaId: scene.fallbackMediaId,
              lighting: scene.lighting,
              cameras: scene.cameras,
              followPointer: scene.followPointer,
              deviceTilt: scene.deviceTilt,
              status: 'PUBLISHED',
            },
          });
          usages.push(
            { field: 'modelMediaId', mediaId: scene.modelMediaId!, entityType: 'Scene3D', entityId: created.id },
            { field: 'fallbackMediaId', mediaId: scene.fallbackMediaId!, entityType: 'Scene3D', entityId: created.id },
          );
        }
      }

      await tx.product.createMany({ data: products.map((p) => ({ ...p, status: 'PUBLISHED' as const })) });
      for (const p of products) usages.push(...mediaRefs(p.data).map((r) => ({ ...r, entityType: 'Product', entityId: p.id })));

      await tx.project.createMany({ data: projects.map((p) => ({ ...p, status: 'PUBLISHED' as const, previewMode: 'FALLBACK' as const })) });
      for (const p of projects) usages.push({ field: 'fallbackMediaId', mediaId: p.fallbackMediaId, entityType: 'Project', entityId: p.id });

      await tx.partner.createMany({ data: partners.map((p) => ({ ...p, status: 'PUBLISHED' as const })) });
      for (const p of partners) usages.push({ field: 'logoId', mediaId: p.logoId, entityType: 'Partner', entityId: p.id });

      await tx.reason.createMany({ data: content.reasons.map((r, position) => ({ ...r, position, status: 'PUBLISHED' as const })) });
      await tx.mediaUsage.createMany({ data: usages, skipDuplicates: true });
    },
    { timeout: 60_000 },
  );
  console.log(
    `• Contenu ${replace ? 'remplacé' : 'créé'} : ${sections.length} sections, ${products.length} produits, ${projects.length} projets, ` +
      `${partners.length} partenaires, ${content.reasons.length} arguments`,
  );
}

async function seedSettings() {
  const seo = { title: content.seo.title, description: content.seo.description, ogImageId: mediaId(content.seo.ogImage) };
  // Coordonnées provisoires, à remplacer dans le CMS (US-065) — coordonnées réelles non fournies.
  await db.siteSettings.upsert({
    where: { id: 1 },
    update: replace ? { seo } : {},
    create: {
      id: 1,
      contactEmail: `contact@${site.domain}`,
      phone: '+237 6 00 00 00 00',
      whatsapp: null,
      address: 'Douala, Cameroun',
      seo,
      notifyEmail: `contact@${site.domain}`,
    },
  });
  console.log(`• Réglages du site présents${replace ? ' (référencement mis à jour)' : ''}`);
}

async function main() {
  const adminId = await seedAdmin();
  await seedTheme();
  await seedMedia(adminId);
  await seedContent();
  await seedSettings();
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());

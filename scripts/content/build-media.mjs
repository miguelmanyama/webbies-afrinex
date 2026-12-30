/**
 * Prépare et envoie les médias du contenu initial, puis écrit `prisma/seed-content/media.json`.
 *
 *   AWS_PROFILE=… S3_BUCKET=afrinex-site-media S3_REGION=eu-north-1 \
 *     node scripts/content/build-media.mjs <dossier-de-rendu> [--dry]
 *
 * Mêmes conventions que la médiathèque du CMS (src/server/storage/keys.ts, process-image.ts) :
 * images → original + AVIF/WebP 640/1280/2560 ; vidéos → desktop.mp4, mobile.mp4, poster.webp ;
 * modèles → media/models/{id}.glb. L'identifiant dérive du contenu : relancer ne duplique rien,
 * et un fichier modifié reçoit une nouvelle clé (cache immuable).
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import sharp from 'sharp';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const [renderDir, flag] = process.argv.slice(2);
if (!renderDir) throw new Error('Usage : node scripts/content/build-media.mjs <dossier-de-rendu> [--dry]');
const dry = flag === '--dry';
const R = (...p) => join(renderDir, ...p);
const TODO = resolve(root, '../..');
const T = (...p) => join(TODO, ...p);

const bucket = process.env.S3_BUCKET ?? 'afrinex-site-media';
const s3 = new S3Client({ region: process.env.S3_REGION ?? 'eu-north-1' });
const IMMUTABLE_CACHE = 'public, max-age=31536000, immutable';
const widths = [640, 1280, 2560];

// ── Sources ──────────────────────────────────────────────────────────────────
const logos = {
  onecollect: T('one-collect/web-one-collect/public/logo/cash_collect_on_dark.png'),
  wizee: T('Wizee/logo/wizee-logo-on-dark.png'),
  meneja: T('frontend-meneja/public/brand/meneja-logo-on-dark.svg'),
  looma: T('looma/frontend-looma/public/logo/looma-logo-dark-bg.png'),
  mtn: T('one-collect/web-one-collect/public/logo/momo_logo.png'),
  orange: T('one-collect/web-one-collect/public/logo/om_logo.png'),
};
const productNames = { onecollect: 'OneCollect', wizee: 'Wizee', meneja: 'Meneja', looma: 'Looma' };
const landing = (f) => T('one-collect/web-one-collect/public/landing', f);

/** slug → { type, file | build(), alt, name } */
const sources = {
  // Scènes 3D des chapitres et leurs rendus de secours.
  ...Object.fromEntries(
    ['origine', 'vision', 'produits', 'impact'].flatMap((s) => [
      [`model-${s}`, { type: 'MODEL3D', file: R('models', `${s}.glb`), alt: '', name: `scene-${s}.glb` }],
      [`fallback-${s}`, { type: 'IMAGE', file: R('stills', `fallback-${s}.jpg`), alt: sceneAlt(s), name: `scene-${s}.jpg` }],
      [`view-${s}-1`, { type: 'IMAGE', file: R('stills', `view-${s}-1.jpg`), alt: sceneAlt(s), name: `vue-${s}-1.jpg` }],
      [`view-${s}-2`, { type: 'IMAGE', file: R('stills', `view-${s}-2.jpg`), alt: sceneAlt(s), name: `vue-${s}-2.jpg` }],
    ]),
  ),
  // Cartes produits : rendu du monolithe + logo du produit.
  ...Object.fromEntries(
    Object.keys(productNames).map((p) => [
      `product-${p}`,
      { type: 'IMAGE', build: () => productCard(p), alt: `${productNames[p]}, une solution Afrinex`, name: `produit-${p}.jpg` },
    ]),
  ),
  // Logos (partenaires) : PNG transparent, détouré.
  ...Object.fromEntries(
    Object.entries(logos).map(([k, f]) => [`logo-${k}`, { type: 'IMAGE', build: () => (k === 'orange' ? orangeOnDark(f) : logoPng(f)), alt: '', name: `logo-${k}.png` }]),
  ),
  'key-hero': { type: 'IMAGE', file: R('stills', 'key-hero.jpg'), alt: 'Le relief camerounais relié à une constellation d’entreprises', name: 'plan-film-afrinex.jpg' },
  'key-suite': { type: 'IMAGE', file: R('stills', 'key-suite.jpg'), alt: 'Les quatre solutions Afrinex au cœur d’une ville qui s’allume', name: 'plan-film-suite.jpg' },
  og: { type: 'IMAGE', file: R('stills', 'og.jpg'), alt: 'Afrinex', name: 'partage-afrinex.jpg' },
  // Captures 16:9 des sites en ligne (projets).
  'project-onecollect': { type: 'IMAGE', file: R('shots', 'project-onecollect.png'), alt: 'Site OneCollect', name: 'projet-onecollect.png' },
  'project-meneja': { type: 'IMAGE', file: R('shots', 'project-meneja.png'), alt: 'Site Meneja', name: 'projet-meneja.png' },
  // Photographies du terrain (visuels OneCollect).
  'photo-celebration': { type: 'IMAGE', file: landing('hero-1.jpg'), alt: 'Une famille camerounaise réunie pour une célébration', name: 'celebration.jpg' },
  'photo-danse': { type: 'IMAGE', file: landing('hero-2.jpg'), alt: 'Une soirée de gala, danse en tenue traditionnelle', name: 'gala.jpg' },
  'photo-famille': { type: 'IMAGE', file: landing('hero-3.jpg'), alt: 'Une grande famille réunie en plein air', name: 'famille.jpg' },
  'photo-communaute': { type: 'IMAGE', file: landing('moment-community.jpg'), alt: 'Un père et son enfant, sourires partagés', name: 'communaute.jpg' },
  'photo-ecole': { type: 'IMAGE', file: landing('moment-school.jpg'), alt: 'Une écolière en classe', name: 'ecole.jpg' },
  'photo-fete': { type: 'IMAGE', file: landing('moment-party.jpg'), alt: 'Une mariée en parure traditionnelle', name: 'fete.jpg' },
  // Films 4K.
  'film-hero': { type: 'VIDEO', dir: R('films', 'hero'), alt: 'Film Afrinex : du relief camerounais au réseau numérique', name: 'film-afrinex-4k.mp4' },
  'film-suite': { type: 'VIDEO', dir: R('films', 'suite'), alt: 'Film : la suite de solutions Afrinex', name: 'film-suite-4k.mp4' },
};

function sceneAlt(s) {
  return {
    origine: 'Relief du littoral camerounais, Douala et Yaoundé illuminées et reliées par des routes de lumière',
    vision: 'Constellation d’entreprises reliées autour d’une plateforme commune',
    produits: 'Quatre monolithes de lumière, un par solution Afrinex',
    impact: 'Une ville la nuit, toits et rues allumés',
  }[s];
}

async function logoPng(file) {
  const input = file.endsWith('.svg') ? await sharp(file, { density: 300 }).png().toBuffer() : readFileSync(file);
  return sharp(input).trim({ threshold: 1 }).resize({ height: 240, withoutEnlargement: true }).png().toBuffer();
}

/**
 * Le fichier Orange Money fourni ne contient que le symbole (flèche noire + flèche orange) :
 * sur fond sombre, la flèche noire passe en blanc et le nom est ajouté à droite, en blanc.
 */
async function orangeOnDark(file) {
  const mark = sharp(await logoPng(file)).ensureAlpha();
  const { data, info } = await mark.raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] < 70 && data[i + 1] < 70 && data[i + 2] < 70) data[i] = data[i + 1] = data[i + 2] = 255;
  }
  const icon = await sharp(data, { raw: info }).png().toBuffer();
  const textW = Math.round(info.height * 4);
  const text = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${textW}" height="${info.height}"><text x="0" y="${Math.round(info.height * 0.66)}" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${Math.round(info.height * 0.5)}" fill="#ffffff">Orange Money</text></svg>`,
  );
  const gap = Math.round(info.height * 0.25);
  return sharp({ create: { width: info.width + gap + textW, height: info.height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: icon, left: 0, top: 0 }, { input: text, left: info.width + gap, top: 0 }])
    .png()
    .toBuffer()
    .then((buf) => sharp(buf).trim({ threshold: 1 }).png().toBuffer());
}

async function productCard(p) {
  const base = sharp(R('stills', `product-${p}.jpg`));
  const { width } = await base.metadata();
  const logo = await sharp(await logoPng(logos[p])).resize({ width: Math.round(width * 0.3), height: Math.round(width * 0.075), fit: 'inside' }).toBuffer();
  const pad = Math.round(width * 0.05);
  const { height: lh } = await sharp(logo).metadata();
  const { height } = await base.metadata();
  return base.composite([{ input: logo, left: pad, top: height - pad - lh }]).jpeg({ quality: 92, mozjpeg: true }).toBuffer();
}

// ── Outils ───────────────────────────────────────────────────────────────────
const sha = (buf) => createHash('sha256').update(buf).digest('hex');
const mimeOf = (buf) =>
  buf[0] === 0xff && buf[1] === 0xd8 ? 'image/jpeg' : buf.subarray(1, 4).toString() === 'PNG' ? 'image/png' : null;

async function exists(key) {
  try {
    await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch {
    return false;
  }
}
let uploaded = 0;
async function put(key, body, contentType) {
  if (dry || (await exists(key))) return;
  await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType, CacheControl: IMMUTABLE_CACHE }));
  uploaded += body.length;
}

function glbStats(buf) {
  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  let triangles = 0;
  for (const mesh of gltf.meshes ?? []) {
    for (const prim of mesh.primitives) {
      const acc = gltf.accessors[prim.indices ?? prim.attributes.POSITION];
      const mode = prim.mode ?? 4;
      triangles += mode === 4 ? Math.floor(acc.count / 3) : Math.max(0, acc.count - 2);
    }
  }
  return { triangles, textures: (gltf.textures ?? []).length };
}

// ── Construction ─────────────────────────────────────────────────────────────
const manifestFile = join(root, 'prisma/seed-content/media.json');
const previous = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, 'utf8')) : {};
const manifest = {};
const year = new Date().getUTCFullYear();

for (const [slug, src] of Object.entries(sources)) {
  if (src.type === 'VIDEO') {
    const desktop = readFileSync(join(src.dir, 'desktop.mp4'));
    const mobile = readFileSync(join(src.dir, 'mobile.mp4'));
    const posterJpg = readFileSync(join(src.dir, 'poster.jpg'));
    const meta = JSON.parse(readFileSync(join(src.dir, 'meta.json'), 'utf8'));
    const id = `m${sha(slug + sha(desktop)).slice(0, 24)}`;
    const createdAt = previous[slug]?.id === id ? previous[slug].createdAt : new Date().toISOString();
    const prefix = `media/videos/${new Date(createdAt).getUTCFullYear()}/${id}/`;
    const poster = await sharp(posterJpg).resize({ width: 1920, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
    await put(`${prefix}desktop.mp4`, desktop, 'video/mp4');
    await put(`${prefix}mobile.mp4`, mobile, 'video/mp4');
    await put(`${prefix}poster.webp`, poster, 'image/webp');
    manifest[slug] = {
      id, type: 'VIDEO', key: `${prefix}desktop.mp4`, mime: 'video/mp4', bytes: desktop.length,
      width: meta.width, height: meta.height, durationMs: meta.durationMs,
      variants: {
        desktop: { key: `${prefix}desktop.mp4`, bytes: desktop.length },
        mobile: { key: `${prefix}mobile.mp4`, bytes: mobile.length },
        poster: { key: `${prefix}poster.webp`, bytes: poster.length },
      },
      posterKey: `${prefix}poster.webp`, meta: null, alt: src.alt, name: src.name, createdAt,
    };
  } else if (src.type === 'MODEL3D') {
    const buf = readFileSync(src.file);
    const id = `m${sha(slug + sha(buf)).slice(0, 24)}`;
    const createdAt = previous[slug]?.id === id ? previous[slug].createdAt : new Date().toISOString();
    const key = `media/models/${id}.glb`;
    await put(key, buf, 'model/gltf-binary');
    manifest[slug] = {
      id, type: 'MODEL3D', key, mime: 'model/gltf-binary', bytes: buf.length, width: null, height: null, durationMs: null,
      variants: {}, posterKey: null, meta: glbStats(buf), alt: src.alt, name: src.name, createdAt,
    };
  } else {
    const buf = src.build ? await src.build() : readFileSync(src.file);
    const mime = mimeOf(buf);
    if (!mime) throw new Error(`${slug} : format d'image inattendu`);
    // Relecture visuelle : DUMP_DIR=… écrit chaque image telle qu'elle sera envoyée.
    if (process.env.DUMP_DIR) writeFileSync(join(process.env.DUMP_DIR, `${slug}.${mime === 'image/png' ? 'png' : 'jpg'}`), buf);
    const id = `m${sha(slug + sha(buf)).slice(0, 24)}`;
    const createdAt = previous[slug]?.id === id ? previous[slug].createdAt : new Date().toISOString();
    const prefix = `media/images/${new Date(createdAt).getUTCFullYear()}/${id}/`;
    const meta = await sharp(buf).metadata();
    const originalKey = `${prefix}original.${mime === 'image/png' ? 'png' : 'jpg'}`;
    await put(originalKey, buf, mime);
    const variants = {};
    for (const w of widths) {
      const resized = sharp(buf).rotate().resize({ width: w, withoutEnlargement: true });
      const [avif, webp] = await Promise.all([
        resized.clone().avif({ quality: 50, effort: 4 }).toBuffer(),
        resized.clone().webp({ quality: 72 }).toBuffer(),
      ]);
      await put(`${prefix}${w}w.avif`, avif, 'image/avif');
      await put(`${prefix}${w}w.webp`, webp, 'image/webp');
      variants[`${w}w.avif`] = { key: `${prefix}${w}w.avif`, bytes: avif.length };
      variants[`${w}w.webp`] = { key: `${prefix}${w}w.webp`, bytes: webp.length };
    }
    manifest[slug] = {
      id, type: 'IMAGE', key: originalKey, mime, bytes: buf.length, width: meta.width, height: meta.height, durationMs: null,
      variants, posterKey: null, meta: null, alt: src.alt, name: src.name, createdAt,
    };
  }
  console.log(`• ${slug.padEnd(22)} ${manifest[slug].id}  ${(manifest[slug].bytes / 1024).toFixed(0)} Ko`);
}

mkdirSync(join(root, 'prisma/seed-content'), { recursive: true });
writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`${Object.keys(manifest).length} médias · ${(uploaded / 1024 / 1024).toFixed(1)} Mo envoyés${dry ? ' (simulation)' : ''} · ${year}`);

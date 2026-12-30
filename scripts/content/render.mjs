/**
 * Rendu des images fixes et des images de films (Chromium sans tête, WebGL sur GPU si disponible).
 *   node scripts/content/render.mjs stills <dossier>
 *   node scripts/content/render.mjs film <hero|suite> <dossier> [largeur hauteur]
 *   node scripts/content/render.mjs test <dossier>
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { films, productCloseups, sceneCameras, sceneLighting } from './shots.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));

async function openRenderer() {
  const bundle = await build({
    entryPoints: [join(here, 'render-entry.mjs')],
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2022',
    logLevel: 'warning',
  });
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('console', (m) => m.type() === 'error' && console.error('[navigateur]', m.text()));
  page.on('pageerror', (e) => console.error('[navigateur]', e.message));
  await page.setContent('<!doctype html><html><body style="margin:0;background:#07111F"></body></html>');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  console.log('GPU :', await page.evaluate(() => window.AFX.gpu()));
  return { browser, page };
}

const save = (file, dataUrl) => writeFileSync(file, Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64'));

async function still(page, out, { name, comp, w, h, light, cam, t = 0.4, bloom }) {
  await page.evaluate(([c, w2, h2, l, b]) => window.AFX.setup(c, w2, h2, l, { bloom: b }), [comp, w, h, light, bloom ?? 0.38]);
  save(join(out, `${name}.jpg`), await page.evaluate(([tt, cc]) => window.AFX.frame(tt, cc, 0.95), [t, cam]));
  console.log('•', name);
}

// ── Parcours de film : spline de Catmull-Rom sur les points clés, vitesse lissée aux extrémités. ──
const cr = (p0, p1, p2, p3, t) => {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
};
function cameraOnPath(keys, u) {
  const e = 0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, u))) / 2;
  const span = e * (keys.length - 1);
  const i = Math.min(keys.length - 2, Math.floor(span));
  const t = span - i;
  const k = (j) => keys[Math.max(0, Math.min(keys.length - 1, j))];
  const vec = (f) => [0, 1, 2].map((a) => cr(f(k(i - 1))[a], f(k(i))[a], f(k(i + 1))[a], f(k(i + 2))[a], t));
  return {
    position: vec((c) => c.position),
    target: vec((c) => c.target),
    fov: cr(k(i - 1).fov, k(i).fov, k(i + 1).fov, k(i + 2).fov, t),
  };
}

const [mode, ...args] = process.argv.slice(2);
const { browser, page } = await openRenderer();
try {
  if (mode === 'test') {
    const out = args[0];
    mkdirSync(out, { recursive: true });
    for (const s of Object.keys(sceneCameras)) {
      for (const [i, cam] of sceneCameras[s].entries()) await still(page, out, { name: `${s}-${i}`, comp: s, w: 960, h: 540, light: sceneLighting[s], cam });
    }
    for (const [f, film] of Object.entries(films)) {
      for (const [i, u] of [0, 0.5, 1].entries()) {
        await still(page, out, { name: `film-${f}-${i}`, comp: film.comp, w: 960, h: 540, light: film.lighting, cam: cameraOnPath(film.keys, u), t: u * film.seconds });
      }
    }
    for (const [p, cam] of Object.entries(productCloseups)) await still(page, out, { name: `p-${p}`, comp: `produits:${p}`, w: 800, h: 600, light: 'DAWN', cam });
  }

  if (mode === 'stills') {
    const out = args[0];
    mkdirSync(out, { recursive: true });
    const W = 2560;
    const H = 1440;
    // Rendus de secours des scènes : même vue que la première caméra du parcours (R12).
    for (const s of Object.keys(sceneCameras)) await still(page, out, { name: `fallback-${s}`, comp: s, w: W, h: H, light: sceneLighting[s], cam: sceneCameras[s][0] });
    // Galerie : les autres vues des parcours.
    for (const s of Object.keys(sceneCameras)) {
      for (const i of [1, 2]) await still(page, out, { name: `view-${s}-${i}`, comp: s, w: W, h: H, light: sceneLighting[s], cam: sceneCameras[s][i] });
    }
    // Cartes produits 4:3.
    for (const [p, cam] of Object.entries(productCloseups)) await still(page, out, { name: `product-${p}`, comp: `produits:${p}`, w: 1600, h: 1200, light: 'DAWN', cam });
    // Image de partage (1200 × 630) et plans clés des films.
    await still(page, out, { name: 'og', comp: 'hero', w: 1200, h: 630, light: 'DUSK', cam: films.hero.keys[2], t: 6 });
    for (const [f, film] of Object.entries(films)) {
      await still(page, out, { name: `key-${f}`, comp: film.comp, w: W, h: H, light: film.lighting, cam: cameraOnPath(film.keys, 0.55), t: film.seconds * 0.55 });
    }
  }

  if (mode === 'film') {
    const [name, out, w = '3840', h = '2160'] = args;
    const film = films[name];
    mkdirSync(out, { recursive: true });
    await page.evaluate(([c, w2, h2, l]) => window.AFX.setup(c, w2, h2, l), [film.comp, Number(w), Number(h), film.lighting]);
    const total = film.seconds * film.fps;
    const started = Date.now();
    for (let f = 0; f < total; f++) {
      const u = f / (total - 1);
      const data = await page.evaluate(([tt, cc]) => window.AFX.frame(tt, cc, 0.94), [f / film.fps, cameraOnPath(film.keys, u)]);
      save(join(out, `f${String(f).padStart(4, '0')}.jpg`), data);
      if (f % 25 === 0) console.log(`${name} ${f}/${total} — ${((Date.now() - started) / 1000).toFixed(0)} s`);
    }
  }
} finally {
  await browser.close();
}

/**
 * Scènes 3D procédurales du site Afrinex (contenu initial du seed).
 * Le même code produit les modèles GLB des chapitres (export Node) et les images / films 4K
 * (rendu navigateur via Playwright). Chaque constructeur renvoie { group, update(t) } :
 * `update` anime les détails (impulsions, scintillement) pour les films, jamais pour le GLB.
 *
 * Direction artistique : nuit camerounaise, matières sombres et mates, lumière portée par
 * de petites sources émissives (villes, nœuds, fentes de lumière). Pas de dégradé décoratif.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const palette = {
  night: '#07111F',
  primary: '#0A84FF',
  accent: '#6CB4FF',
  warm: '#FFB46B',
  ember: '#FF8A4C',
  onecollect: '#0A84FF',
  onecollectSun: '#FFC83D',
  wizee: '#8B6CFF',
  meneja: '#3FE29A',
  looma: '#FF9190',
  loomaIndigo: '#5E72EB',
};

/** Générateur pseudo-aléatoire déterministe : mêmes scènes à chaque génération. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bruit de valeur 2D lissé + fBm (relief). */
function makeNoise(seed) {
  const r = rng(seed);
  const perm = new Uint8Array(512);
  const p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const grad = (h) => (h / 255) * 2 - 1;
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const noise = (x, y) => {
    const xi = Math.floor(x) & 255;
    const yi = Math.floor(y) & 255;
    const xf = x - Math.floor(x);
    const yf = y - Math.floor(y);
    const u = fade(xf);
    const v = fade(yf);
    const aa = grad(perm[perm[xi] + yi]);
    const ab = grad(perm[perm[xi] + yi + 1]);
    const ba = grad(perm[perm[xi + 1] + yi]);
    const bb = grad(perm[perm[xi + 1] + yi + 1]);
    return THREE.MathUtils.lerp(THREE.MathUtils.lerp(aa, ba, u), THREE.MathUtils.lerp(ab, bb, u), v);
  };
  return (x, y, octaves = 5) => {
    let sum = 0;
    let amp = 1;
    let freq = 1;
    let norm = 0;
    for (let o = 0; o < octaves; o++) {
      sum += noise(x * freq, y * freq) * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2.03;
    }
    return sum / norm;
  };
}

const std = (color, opts = {}) =>
  new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.8, metalness: 0.1, ...opts });
const glow = (color, intensity = 2.4) =>
  new THREE.MeshStandardMaterial({
    color: new THREE.Color(color).multiplyScalar(0.25),
    emissive: new THREE.Color(color),
    emissiveIntensity: intensity,
    roughness: 0.5,
    metalness: 0,
  });

/** Fusionne des géométries transformées en un seul maillage (moins d'appels de rendu, GLB léger). */
function merged(parts, material, name) {
  const geos = parts.map(({ geo, matrix }) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(matrix);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
    return g;
  });
  const mesh = new THREE.Mesh(mergeGeometries(geos, false), material);
  mesh.name = name;
  return mesh;
}
const at = (x, y, z, sx = 1, sy = 1, sz = 1, ry = 0) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)),
    new THREE.Vector3(sx, sy, sz),
  );

// ─────────────────────────────────────────────────────────────────────────────
// 1. Origine : relief du littoral camerounais, villes allumées, routes numériques.
// ─────────────────────────────────────────────────────────────────────────────
export const DOUALA = new THREE.Vector3(-7.5, 0, 3.2);
export const YAOUNDE = new THREE.Vector3(6.5, 0, -1.5);

export function terrainHeight() {
  const n = makeNoise(7);
  return (x, z) => {
    const base = n(x * 0.06 + 3, z * 0.06 - 1) * 2.6 + n(x * 0.22, z * 0.22, 3) * 0.45;
    // Mont Cameroun : sommet marqué près du littoral.
    const peak = 6.2 * Math.exp(-((x + 9.5) ** 2 + (z + 3.5) ** 2) / 9);
    // Plateau intérieur légèrement relevé, plaine côtière basse à l'ouest.
    const inland = THREE.MathUtils.smoothstep(x, -14, 6) * 1.6;
    const coast = THREE.MathUtils.smoothstep(-x, 10, 17) * -3.2;
    return base + peak + inland + coast + 0.9;
  };
}

export function buildTerrain({ withArcs = true } = {}) {
  const group = new THREE.Group();
  group.name = 'origine';
  const h = terrainHeight();
  const size = 44;
  const seg = 118;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, Math.max(-0.6, h(pos.getX(i), pos.getZ(i))));
  const flat = geo.toNonIndexed();
  flat.computeVertexNormals();
  const colors = [];
  const c = new THREE.Color();
  const low = new THREE.Color('#1a2b42');
  const mid = new THREE.Color('#2c4463');
  const high = new THREE.Color('#4d6a8c');
  const top = new THREE.Color('#a3b5cb');
  const fp = flat.attributes.position;
  for (let i = 0; i < fp.count; i += 3) {
    const y = (fp.getY(i) + fp.getY(i + 1) + fp.getY(i + 2)) / 3;
    if (y < 1.2) c.copy(low).lerp(mid, Math.max(0, y) / 1.2);
    else if (y < 4) c.copy(mid).lerp(high, (y - 1.2) / 2.8);
    else c.copy(high).lerp(top, Math.min(1, (y - 4) / 3));
    for (let k = 0; k < 3; k++) colors.push(c.r, c.g, c.b);
  }
  flat.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const land = new THREE.Mesh(flat, std('#ffffff', { vertexColors: true, flatShading: true, roughness: 0.92 }));
  land.name = 'relief';
  group.add(land);

  const sea = new THREE.Mesh(new THREE.PlaneGeometry(size * 3, size * 3).rotateX(-Math.PI / 2), std('#0a1a2e', { roughness: 0.4, metalness: 0.2 }));
  sea.position.y = 0.05;
  sea.name = 'ocean';
  group.add(sea);

  // Villes : grappes de petites lumières posées sur le relief.
  const r = rng(11);
  const lights = [];
  const city = (center, count, radius) => {
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2;
      const d = Math.pow(r(), 1.7) * radius;
      const x = center.x + Math.cos(a) * d;
      const z = center.z + Math.sin(a) * d;
      const y = Math.max(0.1, h(x, z));
      const s = 0.035 + r() * 0.05;
      lights.push({ geo: new THREE.BoxGeometry(1, 1, 1), matrix: at(x, y + s * 0.6, z, s, s * (1 + r() * 2.5), s) });
    }
  };
  city(DOUALA, 300, 2.3);
  city(YAOUNDE, 240, 2.0);
  // Villes secondaires et villages le long des routes.
  for (const [x, z, n] of [[-3, 6, 34], [1.5, 2, 28], [-1, -6, 26], [10, 4, 22], [-12, -8, 18], [3, -9, 20], [12, -7, 18]]) city(new THREE.Vector3(x, 0, z), n, 0.9);
  group.add(merged(lights, glow(palette.warm, 1.5), 'villes'));

  if (withArcs) group.add(buildArcs(h).group);
  centerGroup(group);
  return { group, update: () => {} };
}

/** Routes numériques : arcs lumineux qui relient les villes et montent vers le réseau. */
export function buildArcs(h = terrainHeight()) {
  const group = new THREE.Group();
  group.name = 'routes';
  const ends = [
    [DOUALA, YAOUNDE, 3.2],
    [DOUALA, new THREE.Vector3(-3, 0, 6), 1.6],
    [YAOUNDE, new THREE.Vector3(10, 0, 4), 1.5],
    [YAOUNDE, new THREE.Vector3(3, 0, -9), 1.8],
    [DOUALA, new THREE.Vector3(-1, 0, -6), 2.2],
    [YAOUNDE, new THREE.Vector3(12, 0, -7), 1.9],
    [DOUALA, new THREE.Vector3(-12, 0, -8), 2.0],
  ];
  const curves = [];
  const parts = [];
  for (const [a0, b0, lift] of ends) {
    const a = a0.clone().setY(Math.max(0.2, h(a0.x, a0.z)) + 0.1);
    const b = b0.clone().setY(Math.max(0.2, h(b0.x, b0.z)) + 0.1);
    const mid = a.clone().add(b).multiplyScalar(0.5).setY(Math.max(a.y, b.y) + lift);
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    curves.push(curve);
    parts.push({ geo: new THREE.TubeGeometry(curve, 64, 0.018, 5, false), matrix: new THREE.Matrix4() });
  }
  group.add(merged(parts, glow(palette.primary, 1.6), 'arcs'));
  // Impulsions (films uniquement) : petites sphères qui parcourent les arcs.
  const pulses = curves.map((curve, i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), glow(palette.accent, 3.5));
    m.userData = { curve, offset: i * 0.37 };
    group.add(m);
    return m;
  });
  const update = (t) => {
    for (const m of pulses) {
      const p = (t * 0.28 + m.userData.offset) % 1;
      m.position.copy(m.userData.curve.getPoint(p));
    }
  };
  update(0.4);
  return { group, update, pulses };
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. Vision : constellation d'entreprises reliées.
// ─────────────────────────────────────────────────────────────────────────────
export function buildNetwork({ count = 280, radius = 6 } = {}) {
  const group = new THREE.Group();
  group.name = 'vision';
  const r = rng(23);
  const pts = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const rad = Math.sqrt(1 - y * y);
    const th = golden * i;
    const jitter = 0.86 + r() * 0.28;
    pts.push(new THREE.Vector3(Math.cos(th) * rad * radius * jitter, y * radius * 0.62 * jitter, Math.sin(th) * rad * radius * jitter));
  }
  // Arêtes vers les 3 plus proches voisins.
  const edges = new Set();
  pts.forEach((p, i) => {
    pts
      .map((q, j) => [j, p.distanceToSquared(q)])
      .filter(([j]) => j !== i)
      .sort((a, b) => a[1] - b[1])
      .slice(0, 3)
      .forEach(([j]) => edges.add(i < j ? `${i}-${j}` : `${j}-${i}`));
  });
  const up = new THREE.Vector3(0, 1, 0);
  const edgeParts = [...edges].map((key) => {
    const [i, j] = key.split('-').map(Number);
    const a = pts[i];
    const b = pts[j];
    const len = a.distanceTo(b);
    const m = new THREE.Matrix4().compose(
      a.clone().add(b).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize()),
      new THREE.Vector3(1, len, 1),
    );
    return { geo: new THREE.CylinderGeometry(0.011, 0.011, 1, 5, 1, true), matrix: m };
  });
  group.add(merged(edgeParts, glow('#2f5f96', 0.45), 'liens'));

  const node = new THREE.IcosahedronGeometry(1, 1);
  const cold = [];
  const warm = [];
  pts.forEach((p) => {
    const s = 0.045 + r() * 0.08;
    (r() < 0.16 ? warm : cold).push({ geo: node, matrix: at(p.x, p.y, p.z, s, s, s) });
  });
  const coldMesh = merged(cold, glow(palette.primary, 1.0), 'entreprises');
  const warmMesh = merged(warm, glow(palette.warm, 1.3), 'entreprises-actives');
  group.add(coldMesh, warmMesh);

  // Noyau et anneaux : la plateforme commune au centre du réseau.
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 3), std('#0d1b2e', { roughness: 0.25, metalness: 0.85, flatShading: true }));
  core.name = 'plateforme';
  group.add(core);
  const ringParts = [
    { geo: new THREE.TorusGeometry(2.1, 0.012, 6, 160), matrix: new THREE.Matrix4().makeRotationX(Math.PI / 2) },
    { geo: new THREE.TorusGeometry(2.7, 0.009, 6, 180), matrix: new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.PI / 2.4, 0.3, 0)) },
    { geo: new THREE.TorusGeometry(3.3, 0.008, 6, 200), matrix: new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.PI / 1.7, -0.4, 0.2)) },
  ];
  group.add(merged(ringParts, glow(palette.accent, 0.9), 'orbites'));

  centerGroup(group);
  const update = (t) => {
    coldMesh.material.emissiveIntensity = 1.4 + Math.sin(t * 2.1) * 0.3;
    warmMesh.material.emissiveIntensity = 1.7 + Math.sin(t * 3.3 + 1) * 0.5;
    core.rotation.y = t * 0.08;
  };
  return { group, update, core };
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. Produits : quatre monolithes, une fente de lumière à la couleur de chaque produit.
// ─────────────────────────────────────────────────────────────────────────────
export const productOrder = [
  { key: 'onecollect', color: palette.onecollect, second: palette.onecollectSun },
  { key: 'wizee', color: palette.wizee, second: '#B4A6FF' },
  { key: 'meneja', color: palette.meneja, second: '#6B9A5B' },
  { key: 'looma', color: palette.looma, second: palette.loomaIndigo },
];

export function monolithPositions(spread = 1) {
  return productOrder.map((p, i) => {
    const a = THREE.MathUtils.degToRad(-33 + i * 22);
    return { ...p, x: Math.sin(a) * 9 * spread, z: -Math.cos(a) * 9 * spread + 9 * spread, ry: -a };
  });
}

/** `highlight` : clé du produit mis en lumière (les autres fentes restent en veille). */
export function buildMonoliths({ withGround = true, highlight = null } = {}) {
  const group = new THREE.Group();
  group.name = 'produits';
  if (withGround) {
    const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 96).rotateX(-Math.PI / 2), std('#08121f', { roughness: 0.5, metalness: 0.35 }));
    ground.name = 'sol';
    group.add(ground);
    // Trame au sol : fines lignes concentriques.
    const rings = [];
    for (let i = 1; i <= 9; i++) rings.push({ geo: new THREE.RingGeometry(i * 1.9, i * 1.9 + 0.012, 160).rotateX(-Math.PI / 2), matrix: at(0, 0.004, 0) });
    group.add(merged(rings, glow('#1d3a5f', 0.5), 'trame'));
  }
  const body = std('#2a4161', { roughness: 0.34, metalness: 0.5 });
  const slits = [];
  monolithPositions().forEach((p, i) => {
    const h = 4.6 - Math.abs(i - 1.5) * 0.35;
    const mono = new THREE.Mesh(new RoundedBoxGeometry(1.5, h, 0.55, 4, 0.08), body);
    mono.position.set(p.x, h / 2, p.z);
    mono.rotation.y = p.ry;
    mono.name = `monolithe-${p.key}`;
    group.add(mono);
    const dim = highlight && highlight !== p.key;
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.07, h * 0.78, 0.04), glow(p.color, dim ? 0.18 : 2.6));
    slit.userData.dim = dim;
    slit.position.set(0, 0, 0.29);
    slit.name = `lumiere-${p.key}`;
    mono.add(slit);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.03, 0.9), glow(p.second, dim ? 0.08 : 0.9));
    base.position.set(p.x, 0.015, p.z);
    base.rotation.y = p.ry;
    base.name = `socle-${p.key}`;
    group.add(base);
    slits.push(slit);
  });
  // Particules : petits cubes en suspension.
  const r = rng(41);
  const motes = [];
  for (let i = 0; i < 140; i++) {
    const s = 0.015 + r() * 0.03;
    motes.push({ geo: new THREE.BoxGeometry(1, 1, 1), matrix: at((r() - 0.5) * 22, 0.4 + r() * 6, (r() - 0.5) * 16 + 4, s, s, s, r() * 3) });
  }
  const moteMesh = merged(motes, glow(palette.accent, 0.9), 'particules');
  group.add(moteMesh);
  centerGroup(group);
  const update = (t) => {
    slits.forEach((s, i) => !s.userData.dim && (s.material.emissiveIntensity = 2.6 + Math.sin(t * 1.6 + i * 1.3) * 0.5));
    moteMesh.position.y = Math.sin(t * 0.5) * 0.15;
    moteMesh.rotation.y = t * 0.02;
  };
  return { group, update };
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. Impact : une ville qui grandit, toits allumés, rues traversées de lumière.
// ─────────────────────────────────────────────────────────────────────────────
export function buildSkyline({ grid = 24, gap = 1.15, clearCenter = 0 } = {}) {
  const group = new THREE.Group();
  group.name = 'impact';
  const r = rng(57);
  const n = makeNoise(5);
  const towers = [];
  const roofsCold = [];
  const roofsWarm = [];
  const windows = [];
  const half = (grid - 1) / 2;
  for (let i = 0; i < grid; i++) {
    for (let j = 0; j < grid; j++) {
      const x = (i - half) * gap;
      const z = (j - half) * gap;
      const d = Math.hypot(x, z);
      if (d < clearCenter) continue;
      if (r() < 0.12) continue; // places, parcs
      const height = Math.max(0.25, (7.5 * Math.exp(-(d * d) / 70) + (n(x * 0.3, z * 0.3) + 0.5) * 1.6) * (0.55 + r() * 0.75));
      const w = 0.55 + r() * 0.35;
      const dz = 0.55 + r() * 0.35;
      towers.push({ geo: new THREE.BoxGeometry(1, 1, 1), matrix: at(x, height / 2, z, w, height, dz) });
      (r() < 0.3 ? roofsWarm : roofsCold).push({ geo: new THREE.BoxGeometry(1, 1, 1), matrix: at(x, height + 0.012, z, w * 0.7, 0.025, dz * 0.7) });
      // Fenêtres : bandes horizontales émissives sur les tours hautes.
      if (height > 2.2) {
        for (let f = 0.6; f < height - 0.3; f += 0.42) {
          if (r() < 0.45) continue;
          windows.push({ geo: new THREE.BoxGeometry(1, 1, 1), matrix: at(x, f, z + dz / 2 + 0.006, w * 0.82, 0.05, 0.01) });
        }
      }
    }
  }
  group.add(merged(towers, std('#203655', { roughness: 0.5, metalness: 0.45 }), 'tours'));
  group.add(merged(roofsCold, glow(palette.primary, 1.5), 'toits'));
  if (roofsWarm.length) group.add(merged(roofsWarm, glow(palette.warm, 1.6), 'toits-actifs'));
  if (windows.length) group.add(merged(windows, glow('#9cc8ff', 0.8), 'fenetres'));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(grid * gap + 60, grid * gap + 60).rotateX(-Math.PI / 2), std('#081221', { roughness: 0.6, metalness: 0.3 }));
  ground.name = 'sol';
  group.add(ground);
  // Rues lumineuses.
  const streets = [];
  for (let i = 0; i < grid; i += 4) {
    const p = (i - half) * gap + gap / 2;
    streets.push({ geo: new THREE.BoxGeometry(1, 1, 1), matrix: at(p, 0.006, 0, 0.03, 0.01, grid * gap) });
    streets.push({ geo: new THREE.BoxGeometry(1, 1, 1), matrix: at(0, 0.006, p, grid * gap, 0.01, 0.03) });
  }
  group.add(merged(streets, glow(palette.accent, 0.8), 'rues'));
  centerGroup(group);
  return { group, update: () => {} };
}

/**
 * Centre la scène sur l'origine (le site l'enveloppe dans <Center> : centrer à l'export garde
 * les caméras enregistrées valables). `keepFloor` pose le sol à y = 0 au lieu de centrer en hauteur.
 */
function centerGroup(group, { keepFloor = false } = {}) {
  const box = new THREE.Box3().setFromObject(group);
  const c = box.getCenter(new THREE.Vector3());
  for (const child of group.children) {
    child.position.x -= c.x;
    child.position.z -= c.z;
    child.position.y -= keepFloor ? 0 : c.y;
  }
}

/**
 * Le site applique <Center> (centre de la boîte englobante). Décalage vertical qu'applique ce
 * centrage pour une scène posée au sol : les caméras du seed sont exprimées après ce décalage.
 */
export function centerOffsetY(group) {
  const box = new THREE.Box3().setFromObject(group);
  return -box.getCenter(new THREE.Vector3()).y;
}

export const builders = { origine: buildTerrain, vision: buildNetwork, produits: buildMonoliths, impact: buildSkyline };

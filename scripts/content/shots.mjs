/**
 * Caméras des scènes (données pures, sans three.js) : partagées par le rendu des images et
 * films (scripts/content) et par le seed (`Scene3D.cameras`, une vue par étape du scroll).
 * Coordonnées exprimées dans le repère des GLB exportés (scènes centrées sur l'origine).
 */
// Cadrage : sujet décalé en haut à droite, le texte des chapitres occupe le bas à gauche.
export const sceneCameras = {
  origine: [
    { position: [-7.9, 11.35, 27.63], target: [-7.9, -4.65, 1.63], fov: 40 },
    { position: [-3.46, 2.54, 13.25], target: [-9.46, -3.96, 5.25], fov: 38 },
    { position: [11.26, 3.66, 10.67], target: [1.26, -3.84, 3.17], fov: 42 },
  ],
  vision: [
    { position: [-4.94, -0.04, 19.19], target: [-4.94, -1.94, 0.19], fov: 40 },
    { position: [7.31, 2.4, 10.38], target: [-1.69, -1.1, 2.38], fov: 36 },
    { position: [1.18, 0.09, 4.38], target: [-1.22, -0.61, 0.98], fov: 55 },
  ],
  produits: [
    { position: [-3.26, -0.67, 13.15], target: [-3.26, -2.17, 0.65], fov: 40 },
    { position: [-8.49, -2.3, 6.02], target: [-4.69, -1.7, -0.18], fov: 38 },
    { position: [5.22, 1.76, 9.05], target: [0.82, -1.84, 2.05], fov: 40 },
  ],
  impact: [
    { position: [-7.06, 7.55, 25.32], target: [-7.06, -5.45, 1.32], fov: 40 },
    { position: [7.84, -1.25, 15.18], target: [-3.16, -3.25, 3.18], fov: 42 },
    { position: [-0.15, 13.4, 9.29], target: [-3.15, -4.6, 5.79], fov: 50 },
  ],
};

/** Éclairage de chaque chapitre (clés de src/config/three/lighting.ts). */
export const sceneLighting = { origine: 'DUSK', vision: 'DUSK', produits: 'DAWN', impact: 'DUSK' };

/** Gros plan de chaque monolithe (cartes produits, 4:3). */
export const productCloseups = {
  onecollect: { position: [3.25, 0.44, 11.06], target: [-4.9, -1.26, 1.45], fov: 30 },
  wizee: { position: [2.24, 0.61, 12.13], target: [-1.72, -1.09, 0.17], fov: 30 },
  meneja: { position: [0.9, 0.61, 12.74], target: [1.72, -1.09, 0.17], fov: 30 },
  looma: { position: [-0.56, 0.44, 12.81], target: [4.9, -1.26, 1.45], fov: 30 },
};

/** Films 4K : durée, cadence et parcours de caméra (points clés interpolés en douceur). */
export const films = {
  hero: {
    comp: 'hero',
    seconds: 12,
    fps: 25,
    lighting: 'DUSK',
    keys: [
      { position: [-15, -1.2, 15], target: [-7.5, -3, 3], fov: 36 },
      { position: [-6, 2.5, 17], target: [-3, -1.5, 0], fov: 38 },
      { position: [4, 6.5, 11], target: [0, 8.5, -5], fov: 46 },
    ],
  },
  suite: {
    comp: 'suite',
    seconds: 12,
    fps: 25,
    lighting: 'DAWN',
    keys: [
      { position: [-13, 6.5, 12], target: [0, -2.5, 0.5], fov: 40 },
      { position: [-2, 2.5, 13], target: [0, -2, 0.5], fov: 38 },
      { position: [4, -0.6, 6.5], target: [0, -2, 0.5], fov: 44 },
    ],
  },
};

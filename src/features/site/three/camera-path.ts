import { defaultCamera, type SceneCamera, type Vec3 } from './types';

/**
 * Parcours de caméra au scroll (US-180 CA2, US-211 CA3) — module pur, testé.
 * Les vues enregistrées sont réparties uniformément sur la progression du chapitre (0 → 1)
 * et interpolées avec un lissage « smoothstep » entre deux vues consécutives.
 */
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpVec = (a: Vec3, b: Vec3, t: number): Vec3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const smooth = (t: number) => t * t * (3 - 2 * t);

export function cameraAt(cameras: SceneCamera[], progress: number): SceneCamera {
  if (!cameras.length) return defaultCamera;
  if (cameras.length === 1) return cameras[0]!;
  const p = Math.min(1, Math.max(0, Number.isFinite(progress) ? progress : 0));
  const span = p * (cameras.length - 1);
  const i = Math.min(cameras.length - 2, Math.floor(span));
  const t = smooth(span - i);
  const a = cameras[i]!;
  const b = cameras[i + 1]!;
  return { position: lerpVec(a.position, b.position, t), target: lerpVec(a.target, b.target, t), fov: lerp(a.fov, b.fov, t) };
}

/** Décalage d'orientation vers le curseur (US-181 CA1), en unités de scène : ± 0,25 au maximum. */
export const pointerOffset = (x: number, y: number, amount = 0.25): Vec3 => [x * amount, -y * amount, 0];

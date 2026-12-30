import { budgets, uploadLimits } from '@/config/budgets';
import type { SceneCamera, Vec3 } from '@/features/site/three/types';
import { scenesCopy as t } from './copy';

/** Règles pures de l'éditeur de scènes 3D (testées). */
export const MAX_CAMERAS = 8;

export type PerfLevel = 'ok' | 'warn' | 'over';
export type PerfInput = { bytes: number | null; triangles: number | null; textures: number | null };

const rank: Record<PerfLevel, number> = { ok: 0, warn: 1, over: 2 };
const worst = (levels: PerfLevel[]): PerfLevel => levels.reduce<PerfLevel>((a, b) => (rank[b] > rank[a] ? b : a), 'ok');
const level = (v: number, ok: number, warn: number): PerfLevel => (v <= ok ? 'ok' : v <= warn ? 'warn' : 'over');

/** Indicateur vert / orange / rouge (US-215 CA2) : le pire des trois critères ; `null` sans statistiques. */
export function perfLevel({ bytes, triangles, textures }: PerfInput): PerfLevel | null {
  const parts: PerfLevel[] = [];
  if (bytes !== null) parts.push(level(bytes, uploadLimits.MODEL3D.maxBytes * 0.4, uploadLimits.MODEL3D.maxBytes));
  if (triangles !== null) parts.push(level(triangles, budgets.scene.triangles.ok, budgets.scene.triangles.warn));
  if (textures !== null) parts.push(level(textures, budgets.scene.textures.ok, budgets.scene.textures.warn));
  return parts.length ? worst(parts) : null;
}

/** Avertissement au-delà du budget (US-215 CA3). */
export const perfWarning = (l: PerfLevel | null): string | null => (l === 'over' ? t.perfWarning : null);

const round = (v: number) => Math.min(500, Math.max(-500, Math.round(v * 100) / 100));
const vec = (v: Vec3): Vec3 => [round(v[0]), round(v[1]), round(v[2])];

/** Vue courante de l'éditeur → vue enregistrée, arrondie et dans les bornes du schéma (US-211 CA1). */
export function captureView(position: Vec3, target: Vec3, fov: number): SceneCamera {
  return { position: vec(position), target: vec(target), fov: Math.min(90, Math.max(15, Math.round(fov))) };
}

/** Déplace une vue dans le parcours (US-211 CA2). */
export function moveCamera(cameras: SceneCamera[], index: number, delta: -1 | 1): SceneCamera[] {
  const to = index + delta;
  if (index < 0 || index >= cameras.length || to < 0 || to >= cameras.length) return cameras;
  const next = [...cameras];
  [next[index], next[to]] = [next[to]!, next[index]!];
  return next;
}

/** Raison qui bloque la publication (US-214 CA2, R12), sinon `null`. */
export function publishBlocker(s: { modelMediaId: string | null; fallbackMediaId: string | null }): string | null {
  if (!s.fallbackMediaId) return t.fallbackMissing;
  if (!s.modelMediaId) return t.modelMissing;
  return null;
}

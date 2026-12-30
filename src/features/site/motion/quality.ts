import { budgets } from '@/config/budgets';

/**
 * Qualité adaptative (US-183) — règles pures, testées.
 * - `high`   : narration complète, 3 plans de parallaxe, vidéos desktop, 3D pleine résolution.
 * - `medium` : vidéos `mobile.mp4`, 2 plans de parallaxe, résolution 3D réduite (CA2).
 * - `low`    : version simplifiée (US-177) et rendu de secours 3D (US-182) (CA3).
 * La réduction des mouvements impose `low` et prime sur tout réglage (R11).
 */
export type Quality = 'high' | 'medium' | 'low';

export type QualitySignals = {
  reducedMotion: boolean;
  /** `navigator.deviceMemory` (Go), absent hors Chromium. */
  deviceMemory?: number;
  hardwareConcurrency?: number;
  /** `navigator.connection.effectiveType` : 'slow-2g' | '2g' | '3g' | '4g'. */
  effectiveType?: string;
  saveData?: boolean;
  /** Nom du GPU (WEBGL_debug_renderer_info), `null` si WebGL est indisponible. */
  gpuRenderer?: string | null;
};

/** GPU logiciels ou d'entrée de gamme connus pour ne pas tenir 50 fps en 3D. */
const WEAK_GPU = /swiftshader|llvmpipe|software|mali-[4t][0-9]{1,2}\b|adreno \(tm\) [1-4][0-9]{2}\b|powervr sgx|intel\(r\) hd graphics [2-4]/i;

export function detectQuality(s: QualitySignals): Quality {
  if (s.reducedMotion) return 'low';
  if (s.saveData || s.effectiveType === 'slow-2g' || s.effectiveType === '2g') return 'low';
  if (s.gpuRenderer === null) return 'medium'; // sans WebGL : narration conservée, 3D remplacée par son secours (US-182 CA1)

  let score = 0;
  if (s.deviceMemory !== undefined) score += s.deviceMemory >= 8 ? 2 : s.deviceMemory >= 4 ? 1 : s.deviceMemory <= 2 ? -2 : 0;
  if (s.hardwareConcurrency !== undefined) score += s.hardwareConcurrency >= 8 ? 1 : s.hardwareConcurrency <= 2 ? -2 : 0;
  if (s.gpuRenderer && WEAK_GPU.test(s.gpuRenderer)) score -= 2;
  if (s.effectiveType === '3g') score -= 2;

  if (score <= -3) return 'low';
  // Aucun indice (Safari, Firefox) : valeur moyenne par défaut, sauf si le matériel est clairement solide.
  return score >= 2 ? 'high' : 'medium';
}

export const downgrade = (q: Quality): Quality => (q === 'high' ? 'medium' : 'low');

/**
 * Surveillance de la fréquence d'images (CA4) : renvoie `true` quand la fréquence reste sous le seuil
 * pendant toute la fenêtre. `samples` = horodatages des images (ms), du plus ancien au plus récent.
 */
export function isSustainedLowFps(
  samples: number[],
  minFps: number = budgets.quality.minFps,
  windowMs: number = budgets.quality.lowFpsWindowMs,
): boolean {
  if (samples.length < 2) return false;
  const last = samples[samples.length - 1]!;
  if (last - samples[0]! < windowMs) return false;
  // Chaque seconde de la fenêtre doit être sous le seuil (une seule bonne seconde suffit à innocenter).
  for (let end = last; end - 1000 >= last - windowMs; end -= 1000) {
    const frames = samples.filter((t) => t > end - 1000 && t <= end).length;
    if (frames >= minFps) return false;
  }
  return true;
}

/** Capacités dérivées d'un niveau de qualité (CA2, CA3). */
export function qualityCaps(q: Quality) {
  return {
    immersive: q !== 'low',
    parallaxLayers: q === 'high' ? 3 : q === 'medium' ? 2 : 0,
    videoVariant: q === 'high' ? ('desktop' as const) : q === 'medium' ? ('mobile' as const) : ('poster' as const),
    scene3d: q !== 'low',
    /** Densité de pixels maximale du canevas 3D. */
    dpr: q === 'high' ? 2 : 1,
  };
}

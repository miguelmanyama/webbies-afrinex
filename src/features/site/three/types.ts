import type { LightingKey } from '@/config/three/lighting';

/** Vue de caméra enregistrée dans l'éditeur (US-211) : une étape du parcours au scroll. */
export type Vec3 = [number, number, number];
export type SceneCamera = { position: Vec3; target: Vec3; fov: number };

/** Scène 3D publiée d'un chapitre, prête pour le site (US-180 → US-182). */
export type SiteScene = {
  id: string;
  modelUrl: string;
  /** Rendu de secours obligatoire (R12) : image ou vidéo de la médiathèque. */
  fallbackMediaId: string;
  lighting: LightingKey;
  cameras: SceneCamera[];
  followPointer: boolean;
  deviceTilt: boolean;
};

export const defaultCamera: SceneCamera = { position: [0, 1.2, 6], target: [0, 0.6, 0], fov: 40 };

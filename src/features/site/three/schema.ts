import { z } from 'zod';
import { lightingKeys } from '@/config/three/lighting';

/**
 * Contenu d'une scène 3D (US-210 → US-214) : partagé par la lecture publique et l'éditeur.
 * Lecture tolérante (valeurs par défaut) ; la publication exige en plus un modèle et un secours.
 */
const coord = z.number().finite().min(-500).max(500);
export const vec3Schema = z.tuple([coord, coord, coord]);

export const sceneCameraSchema = z.object({
  position: vec3Schema,
  target: vec3Schema,
  fov: z.number().min(15).max(90).default(40),
});

/** 8 vues au plus : une par étape du parcours de caméra (US-211). */
export const sceneCamerasSchema = z.array(sceneCameraSchema).max(8);

export const sceneDataSchema = z.object({
  modelMediaId: z.string().min(1).nullish().transform((v) => v ?? null),
  fallbackMediaId: z.string().min(1).nullish().transform((v) => v ?? null),
  lighting: z.enum(lightingKeys).default('DUSK'),
  cameras: sceneCamerasSchema.default([]),
  followPointer: z.boolean().default(true),
  deviceTilt: z.boolean().default(true),
});
export type SceneData = z.infer<typeof sceneDataSchema>;

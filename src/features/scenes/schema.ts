import { z } from 'zod';
import { lightingKeys } from '@/config/three/lighting';
import { sceneCamerasSchema } from '@/features/site/three/schema';

/**
 * Brouillon d'une scène (US-210 → US-214). Le rendu de secours peut manquer en brouillon ;
 * il est exigé à la publication (zod côté flux de publication + contrainte CHECK en base, R12).
 */
const mediaId = z.string().min(1).max(64).nullable();

export const sceneDraftSchema = z.object({
  sectionId: z.string().min(1).max(64),
  modelMediaId: mediaId,
  fallbackMediaId: mediaId,
  lighting: z.enum(lightingKeys),
  cameras: sceneCamerasSchema,
  followPointer: z.boolean(),
  deviceTilt: z.boolean(),
});
export type SceneDraftInput = z.infer<typeof sceneDraftSchema>;

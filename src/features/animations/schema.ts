import { z } from 'zod';
import { easingKeys, motionBounds, type EasingKey } from '@/config/motion/bounds';
import { SECTION_KEY } from '@/config/motion/elements';
import { presetAllowedFor, presetKeys } from '@/config/motion/presets';
import { animationsCopy as t } from './copy';

/** Bornes de `config/motion/bounds.ts` : le serveur refuse toute valeur hors bornes (US-202 CA5, R10). */
const bounded = (key: keyof typeof motionBounds) => {
  const { min, max } = motionBounds[key];
  return z.number().int().min(min, `Minimum ${min}`).max(max, `Maximum ${max}`);
};

export const motionParamsSchema = z.object({
  duration: bounded('duration'),
  delay: bounded('delay'),
  intensity: bounded('intensity'),
  easing: z.enum(easingKeys as [EasingKey, ...EasingKey[]]),
});

const id = z.string().min(1).max(64);
const elementKey = z.string().regex(/^[a-z][a-z0-9]{0,39}$/);

export const saveAnimationSchema = z
  .object({ sectionId: id, elementKey, preset: z.enum(presetKeys), params: motionParamsSchema })
  .refine((v) => presetAllowedFor(v.preset, v.elementKey === SECTION_KEY ? 'section' : 'element'), { path: ['preset'], message: t.presetSectionOnly });

/** Sans `elementKey` : interrupteur de la section entière (US-204 CA2). */
export const toggleAnimationSchema = z.object({ sectionId: id, elementKey: elementKey.optional(), enabled: z.boolean() });

export type SaveAnimationInput = z.infer<typeof saveAnimationSchema>;
export type ToggleAnimationInput = z.infer<typeof toggleAnimationSchema>;

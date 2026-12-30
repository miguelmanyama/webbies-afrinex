import { z } from 'zod';
import { templateKinds } from './rules';

const id = z.string().min(1).max(64);

export const reorderSchema = z.object({ ids: z.array(id).min(1).max(100) });
export const visibilitySchema = z.object({ id, visible: z.boolean() });
export const addTemplateSchema = z.object({ kind: z.enum(templateKinds), afterId: id.nullable() });
export const sectionRefSchema = z.object({ id });

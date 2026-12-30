'use client';
import { toast } from 'sonner';
import type { ActionResult } from '@/core/action-result';
import type { PublishOutcome } from './actions';
import { previewCopy } from './copy';

/**
 * Retour d'une publication (US-132) : version créée, puis avertissement de budget s'il y a lieu
 * (US-132 CA5, US-242 CA3 : la publication n'est jamais bloquée par le budget). Renvoie `true` si publié.
 */
export function reportPublish(result: ActionResult<PublishOutcome>): boolean {
  if (!result.ok) {
    toast.error(result.error.message);
    return false;
  }
  toast.success(previewCopy.published(result.data.versionId, result.data.count));
  if (result.data.warning) toast.warning(result.data.warning, { duration: 10_000 });
  return true;
}

/** Résultat d'action simple → toast ; renvoie `true` en cas de succès. */
export function reportResult(result: ActionResult<unknown>, success: string): boolean {
  if (result.ok) toast.success(success);
  else toast.error(result.error.message);
  return result.ok;
}

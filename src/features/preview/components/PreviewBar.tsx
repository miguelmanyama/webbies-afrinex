'use client';
import { ListChecks, LogOut } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { apiRoutes, cmsRoutes } from '@/config/routes';
import { previewCopy } from '../copy';

const noop = () => () => undefined;
/** Vrai dans l'iframe du panneau de prévisualisation du CMS (le panneau a déjà sa propre barre). */
const inFrame = () => window.self !== window.top;

/**
 * US-130 CA2 : barre ocre « Mode prévisualisation — non visible du public », fixée en haut,
 * avec « Quitter » (POST, jamais un lien préchargé) et l'accès aux modifications en attente.
 */
export function PreviewBar() {
  const framed = useSyncExternalStore(noop, inFrame, () => false);
  if (framed) return null;
  return (
    <div role="status" className="sticky top-0 z-[70] flex flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-warning px-4 py-1.5 text-inverse-foreground">
      <p className="font-mono text-[11px] tracking-widest uppercase">{previewCopy.bar}</p>
      <a href={cmsRoutes.preview} className="inline-flex items-center gap-1 text-xs font-semibold underline underline-offset-2">
        <ListChecks className="size-3.5" aria-hidden />
        {previewCopy.pendingLink}
      </a>
      <form action={apiRoutes.preview} method="post">
        <button type="submit" className="inline-flex items-center gap-1 rounded-full border border-current px-2.5 py-0.5 text-xs font-semibold hover:bg-background/10">
          <LogOut className="size-3.5" aria-hidden />
          {previewCopy.exit}
        </button>
      </form>
    </div>
  );
}

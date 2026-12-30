import { PencilLine } from 'lucide-react';
import type { ReactNode } from 'react';
import { previewCopy } from '../copy';

/**
 * Prévisualisation uniquement (US-131 CA2, CA3) : bloc modifié entouré de pointillés ocre, avec un lien
 * vers son éditeur (`target="_top"` pour sortir de l'iframe du panneau CMS). Jamais rendu pour le public.
 */
export function PreviewMark({ href, children }: { href: string; children: ReactNode }) {
  return (
    <div className="relative outline-2 -outline-offset-4 outline-warning outline-dashed" data-preview-pending>
      <a
        href={href}
        target="_top"
        className="absolute top-3 right-3 z-30 inline-flex items-center gap-1.5 rounded-full bg-warning px-3 py-1 font-mono text-[11px] tracking-wider text-inverse-foreground uppercase shadow-cine-sm hover:opacity-90"
      >
        <PencilLine className="size-3.5" aria-hidden />
        {previewCopy.modifiedBlock} · {previewCopy.editBlock}
      </a>
      {children}
    </div>
  );
}

'use client';
import { Eye, Save, Send } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { formatTime } from '@/core/utils/dates';
import { cn } from '@/core/utils/cn';
import { AfxStatusBadge, type AfxStatus } from './AfxStatusBadge';
import { cmsCopy } from './copy';

type Props = {
  status?: AfxStatus;
  /** Dernier enregistrement du brouillon (autosauvegarde, US-083). */
  savedAt?: Date | null;
  saving?: boolean;
  dirty?: boolean;
  onSave?: () => void;
  /** URL de prévisualisation (`/api/preview?enable=1`) ou callback. */
  previewHref?: string;
  onPreview?: () => void;
  onPublish?: () => void;
  publishing?: boolean;
  /** Raison du blocage (ex. aperçu de secours manquant, contraste insuffisant). */
  publishDisabledReason?: string | null;
  /** Le rôle courant peut-il publier ce contenu ? */
  canPublish?: boolean;
  extra?: ReactNode;
  className?: string;
};

/** Barre d'édition : Enregistrer le brouillon · Prévisualiser · Publier, et état de l'autosauvegarde. */
export function AfxPublishBar({
  status,
  savedAt,
  saving,
  dirty,
  onSave,
  previewHref,
  onPreview,
  onPublish,
  publishing,
  publishDisabledReason,
  canPublish = true,
  extra,
  className,
}: Props) {
  const saveState = saving ? cmsCopy.saving : dirty ? cmsCopy.unsaved : savedAt ? cmsCopy.savedAt(formatTime(savedAt)) : null;
  return (
    <div
      className={cn(
        'sticky bottom-0 z-10 flex flex-wrap items-center gap-3 border-t border-border bg-background/95 px-4 py-3 backdrop-blur sm:px-6',
        className,
      )}
    >
      {status && <AfxStatusBadge status={status} />}
      <p className="text-xs text-muted-foreground" aria-live="polite">
        {saveState}
      </p>
      {publishDisabledReason && <p className="text-xs text-warning">{publishDisabledReason}</p>}
      <div className="ml-auto flex flex-wrap items-center gap-2">
        {extra}
        {onSave && (
          <Button type="button" variant="outline" size="sm" onClick={onSave} disabled={saving}>
            <Save aria-hidden />
            {cmsCopy.saveDraft}
          </Button>
        )}
        {previewHref ? (
          <Button asChild variant="secondary" size="sm">
            <a href={previewHref} target="_blank" rel="noopener">
              <Eye aria-hidden />
              {cmsCopy.preview}
            </a>
          </Button>
        ) : (
          onPreview && (
            <Button type="button" variant="secondary" size="sm" onClick={onPreview}>
              <Eye aria-hidden />
              {cmsCopy.preview}
            </Button>
          )
        )}
        {onPublish && canPublish && (
          <Button type="button" size="sm" onClick={onPublish} disabled={publishing || saving || Boolean(publishDisabledReason)}>
            <Send aria-hidden />
            {cmsCopy.publish}
          </Button>
        )}
      </div>
    </div>
  );
}

'use client';
import { AlertTriangle, ExternalLink, Trash2 } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { AfxConfirmDialog } from '@/components/cms/AfxConfirmDialog';
import { AfxTextArea } from '@/components/cms/AfxField';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { formatBytes } from '@/config/budgets';
import { formatDateTime } from '@/core/utils/dates';
import { deleteMedia, updateAlt } from '../actions';
import { mediaCopy } from '../copy';
import type { MediaDetail } from '../queries';
import { formatDuration } from '../rules';
import { ALT_MAX } from '../schema';
import { MediaThumb } from './MediaThumb';

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-border py-2 text-sm last:border-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right text-foreground">{children}</dd>
    </div>
  );
}

/** US-124 : aperçu, auteur, date, dimensions, poids, texte alternatif modifiable, usages ; US-125 : suppression. */
export function MediaDetailSheet({ media, closeHref }: { media: MediaDetail; closeHref: string }) {
  const router = useRouter();
  const [alt, setAlt] = useState(media.alt);
  const [pending, startTransition] = useTransition();
  const close = () => router.replace(closeHref, { scroll: false });
  const used = media.usageCount > 0;

  function saveAlt() {
    startTransition(async () => {
      try {
        const result = await updateAlt({ mediaId: media.id, alt });
        if (result.ok) toast.success(mediaCopy.altSaved);
        else toast.error(result.error.fieldErrors?.alt?.[0] ?? result.error.message);
      } catch {
        toast.error(mediaCopy.uploadMissing);
      }
    });
  }

  async function remove() {
    const result = await deleteMedia({ mediaId: media.id });
    if (!result.ok) {
      toast.error(result.error.message);
      return false;
    }
    toast.success(mediaCopy.deleted);
    close();
  }

  return (
    <Sheet open onOpenChange={(open) => !open && close()}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 overflow-y-auto bg-surface p-0 sm:max-w-md">
        <SheetHeader className="border-b border-border p-5">
          <SheetTitle className="truncate pr-8">{media.name}</SheetTitle>
          <SheetDescription>
            {mediaCopy.typeLabels[media.type]} ·{' '}
            {media.uploadedBy ? mediaCopy.uploadedBy(media.uploadedBy, formatDateTime(media.createdAt)) : mediaCopy.uploadedOn(formatDateTime(media.createdAt))}
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-col gap-6 p-5">
          {media.type === 'VIDEO' ? (
            <video src={media.url} poster={media.posterUrl ?? undefined} controls muted playsInline preload="metadata" className="aspect-video w-full rounded bg-surface-2" />
          ) : (
            <MediaThumb type={media.type} thumbUrl={media.thumbUrl} alt={media.alt || media.name} sizes="420px" />
          )}

          {media.overBudget && (
            <p role="alert" className="flex gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              {mediaCopy.overBudgetAlert(formatBytes(media.servedBytes), formatBytes(media.budgetBytes))}
            </p>
          )}

          <dl>
            {media.width && media.height ? (
              <Row label={mediaCopy.dimensions}>
                {media.width} × {media.height} px
              </Row>
            ) : null}
            <Row label={mediaCopy.weight}>{formatBytes(media.bytes)}</Row>
            {media.servedBytes !== media.bytes && <Row label={mediaCopy.servedWeight}>{formatBytes(media.servedBytes)}</Row>}
            {media.durationMs !== null && <Row label={mediaCopy.duration}>{formatDuration(media.durationMs)}</Row>}
            {media.meta && (
              <>
                <Row label={mediaCopy.triangles}>{media.meta.triangles.toLocaleString('fr-FR')}</Row>
                <Row label={mediaCopy.textures}>{media.meta.textures}</Row>
              </>
            )}
            {media.variants.length > 0 && (
              <Row label={mediaCopy.versions}>
                <ul className="flex flex-col items-end gap-0.5 font-mono text-xs">
                  {media.variants.map((v) => (
                    <li key={v.name}>
                      {v.name} · {formatBytes(v.bytes)}
                    </li>
                  ))}
                </ul>
              </Row>
            )}
          </dl>

          {media.type === 'VIDEO' && media.posterUrl && (
            <div className="flex flex-col gap-2">
              <p className="text-sm text-muted-foreground">{mediaCopy.poster}</p>
              <span className="relative block aspect-video overflow-hidden rounded bg-surface-2">
                <Image src={media.posterUrl} alt="" fill sizes="420px" className="object-cover" />
              </span>
            </div>
          )}

          {(media.type === 'IMAGE' || media.type === 'VIDEO' || media.type === 'ICON') && (
            <div className="flex flex-col gap-2">
              <AfxTextArea
                id="media-alt"
                label={mediaCopy.alt}
                hint={mediaCopy.altHint}
                rows={2}
                value={alt}
                maxLength={ALT_MAX}
                count={{ value: alt.length, max: ALT_MAX }}
                onChange={(e) => setAlt(e.target.value)}
              />
              <Button type="button" size="xs" variant="outline" className="self-end" onClick={saveAlt} disabled={pending || alt === media.alt}>
                {mediaCopy.saveAlt}
              </Button>
            </div>
          )}

          <section aria-labelledby="media-usages">
            <h3 id="media-usages" className="mb-2 text-sm font-semibold text-foreground">
              {mediaCopy.usages} <span className="font-mono text-xs text-muted-foreground">({media.usages.length})</span>
            </h3>
            {media.usages.length ? (
              <ul className="flex flex-col gap-1">
                {media.usages.map((u) => (
                  <li key={u.label + (u.href ?? '')} className="text-sm">
                    {u.href ? (
                      <Link href={u.href} className="inline-flex items-center gap-1.5 text-accent-text hover:underline">
                        {u.label}
                        <ExternalLink className="size-3" aria-hidden />
                      </Link>
                    ) : (
                      <span className="text-foreground">{u.label}</span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">{mediaCopy.noUsage}</p>
            )}
          </section>
        </div>

        <div className="mt-auto flex justify-between gap-2 border-t border-border p-5">
          <Button asChild variant="ghost" size="sm">
            <a href={media.url} target="_blank" rel="noopener">
              {mediaCopy.open}
              <ExternalLink aria-hidden />
            </a>
          </Button>
          {used ? (
            // US-125 CA1 : bouton désactivé, raison lisible au survol et par les lecteurs d'écran.
            <span title={mediaCopy.deleteBlocked(media.usageCount)}>
              <Button type="button" variant="destructive" size="sm" disabled aria-describedby="media-delete-blocked">
                <Trash2 aria-hidden />
                {mediaCopy.delete}
              </Button>
              <span id="media-delete-blocked" className="sr-only">
                {mediaCopy.deleteBlocked(media.usageCount)}
              </span>
            </span>
          ) : (
            <AfxConfirmDialog
              title={mediaCopy.deleteTitle(media.name)}
              description={mediaCopy.deleteBody}
              confirmLabel={mediaCopy.delete}
              tone="destructive"
              onConfirm={remove}
              trigger={
                <Button type="button" variant="destructive" size="sm">
                  <Trash2 aria-hidden />
                  {mediaCopy.delete}
                </Button>
              }
            />
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

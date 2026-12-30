'use client';
import { AlertCircle, CalendarClock, PencilLine, Send, Undo2 } from 'lucide-react';
import Link from 'next/link';
import { useId, useMemo, useState, useTransition } from 'react';
import { AfxConfirmDialog } from '@/components/cms/AfxConfirmDialog';
import { cmsCopy } from '@/components/cms/copy';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/core/utils/cn';
import { formatDateTime, formatTime, parseDoualaLocal } from '@/core/utils/dates';
import { discardChange, publishSelection, scheduleSelection } from '../actions';
import { previewCopy } from '../copy';
import { reportPublish, reportResult } from '../feedback';
import type { PendingChange } from '../pending';
import { isSchedulable } from '../rules';

type Props = {
  changes: PendingChange[];
  /** Appelé après une publication ou une annulation (rechargement de l'aperçu). */
  onChanged: () => void;
};

const actionTone: Record<PendingChange['action'], string> = {
  create: 'bg-primary/10 text-accent-text',
  update: 'bg-warning/10 text-warning',
  delete: 'bg-destructive/10 text-destructive',
  order: 'bg-surface-3 text-muted-foreground',
};

/**
 * Modifications en attente (US-131) : bloc, champs, auteur et heure ; une modification invalide est
 * signalée en rouge et ne peut pas être cochée (US-131 CA4, US-133 CA2). Publication de la sélection en
 * une seule version (US-133 CA3), programmation (US-133 CA4) et annulation d'un brouillon (US-134).
 * La liste ne contient que les domaines du rôle courant (US-133 CA5, filtrée côté serveur).
 */
export function PendingChanges({ changes, onChanged }: Props) {
  const id = useId();
  const valid = useMemo(() => changes.filter((c) => !c.invalid), [changes]);
  const [selected, setSelected] = useState<Set<string>>(() => new Set(valid.map((c) => c.key)));
  const [source, setSource] = useState(changes);
  const [pending, startTransition] = useTransition();
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleAt, setScheduleAt] = useState('');

  // Nouvelle liste du serveur : la sélection ne garde que les éléments encore présents et valides.
  if (source !== changes) {
    setSource(changes);
    setSelected((prev) => new Set(valid.filter((c) => prev.has(c.key)).map((c) => c.key)));
  }

  const chosen = changes.filter((c) => selected.has(c.key) && !c.invalid);
  const targets = chosen.map((c) => ({ type: c.type, id: c.id }));
  const allSelected = valid.length > 0 && chosen.length === valid.length;
  const schedulable = chosen.length > 0 && chosen.every((c) => isSchedulable(c.type));
  const scheduleDate = scheduleAt ? parseDoualaLocal(scheduleAt) : null;

  function toggle(key: string, on: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
  }

  function publish() {
    startTransition(async () => {
      if (reportPublish(await publishSelection({ targets }))) onChanged();
    });
  }

  function schedule() {
    if (!scheduleDate) return;
    startTransition(async () => {
      const result = await scheduleSelection({ targets, publishAt: scheduleDate.toISOString() });
      if (result.ok) {
        reportResult(result, previewCopy.scheduled(result.data.count, result.data.label));
        setScheduleOpen(false);
        setScheduleAt('');
        onChanged();
      } else reportResult(result, '');
    });
  }

  return (
    <aside className="flex w-full flex-col rounded-md border border-border bg-surface lg:w-96 lg:shrink-0" aria-labelledby={`${id}-title`}>
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 id={`${id}-title`} className="text-sm font-semibold">
          {previewCopy.pendingCount(changes.length)}
        </h2>
        {valid.length > 1 && (
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <Checkbox checked={allSelected} onCheckedChange={(on) => setSelected(on ? new Set(valid.map((c) => c.key)) : new Set())} />
            {previewCopy.selectAll}
          </label>
        )}
      </header>

      {changes.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">{previewCopy.noPending}</p>
      ) : (
        <ul className="flex max-h-[60dvh] flex-col divide-y divide-border overflow-y-auto">
          {changes.map((c) => (
            <li key={c.key} className={cn('flex gap-3 px-4 py-3', c.invalid && 'bg-destructive/5')}>
              <Checkbox
                className="mt-0.5"
                checked={!c.invalid && selected.has(c.key)}
                disabled={Boolean(c.invalid) || pending}
                onCheckedChange={(on) => toggle(c.key, on)}
                aria-label={c.label}
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={cn('rounded-full px-1.5 py-px font-mono text-[10px] tracking-wider uppercase', actionTone[c.action])}>
                    {previewCopy.actions[c.action]}
                  </span>
                  {c.scheduledAt && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-1.5 py-px font-mono text-[10px] text-accent-text uppercase">
                      <CalendarClock className="size-3" aria-hidden />
                      {formatDateTime(c.scheduledAt)}
                    </span>
                  )}
                </div>
                <p className="mt-1 truncate text-sm font-medium text-foreground">{c.label}</p>
                {c.fields.length > 0 && <p className="truncate text-xs text-muted-foreground">{c.fields.join(', ')}</p>}
                {(c.author || c.at) && (
                  <p className="font-mono text-[11px] text-subtle-foreground">
                    {[c.author, c.at ? formatTime(c.at) : null].filter(Boolean).join(' · ')}
                  </p>
                )}
                {c.invalid && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-destructive">
                    <AlertCircle className="size-3.5 shrink-0" aria-hidden />
                    {c.invalid}
                  </p>
                )}
                <div className="mt-2 flex items-center gap-1">
                  <Button asChild variant="ghost" size="xs">
                    <Link href={c.href}>
                      <PencilLine aria-hidden />
                      {previewCopy.open}
                    </Link>
                  </Button>
                  {c.type !== 'Theme' && (
                    <AfxConfirmDialog
                      title={cmsCopy.discardTitle}
                      description={cmsCopy.discardBody}
                      confirmLabel={cmsCopy.discard}
                      tone="destructive"
                      onConfirm={async () => {
                        const ok = reportResult(await discardChange({ type: c.type, id: c.id }), cmsCopy.discarded);
                        if (ok) onChanged();
                        return ok;
                      }}
                      trigger={
                        <Button type="button" variant="ghost" size="xs" disabled={pending}>
                          <Undo2 aria-hidden />
                          {previewCopy.discard}
                        </Button>
                      }
                    />
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {changes.length > 0 && (
        <footer className="mt-auto flex flex-wrap gap-2 border-t border-border px-4 py-3">
          <Button type="button" size="sm" className="flex-1" disabled={pending || chosen.length === 0} onClick={publish}>
            <Send aria-hidden />
            {previewCopy.publishSelection(chosen.length)}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending || !schedulable}
            title={chosen.length && !schedulable ? previewCopy.scheduleOnlySections : undefined}
            onClick={() => setScheduleOpen(true)}
          >
            <CalendarClock aria-hidden />
            {previewCopy.schedule}
          </Button>
        </footer>
      )}

      <Dialog open={scheduleOpen} onOpenChange={setScheduleOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{previewCopy.scheduleTitle}</DialogTitle>
            <DialogDescription>{previewCopy.scheduleIntro}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-at`}>{previewCopy.scheduleAt}</Label>
            <Input id={`${id}-at`} type="datetime-local" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} />
            <p className="text-xs text-muted-foreground">{cmsCopy.scheduleTz}</p>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setScheduleOpen(false)} disabled={pending}>
              {cmsCopy.cancel}
            </Button>
            <Button type="button" onClick={schedule} disabled={pending || !scheduleDate}>
              {previewCopy.scheduleConfirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </aside>
  );
}

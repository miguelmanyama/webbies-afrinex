'use client';
import { CalendarClock } from 'lucide-react';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { AfxSchedulePicker, type ScheduleState } from '@/components/cms/AfxSchedulePicker';
import { Button } from '@/components/ui/button';
import { formatDateTime } from '@/core/utils/dates';
import { clearSectionSchedule, scheduleSection } from '../actions';
import { sectionsCopy as t } from '../copy';

type Props = { id: string; publishAt: string | null; unpublishAt: string | null; disabled?: boolean };

const toDate = (v: string | null) => (v ? new Date(v) : null);

/**
 * US-084 : date de publication du brouillon et date de retrait (Africa/Douala), contrôle R6
 * côté navigateur (`AfxSchedulePicker`) et côté serveur. La tâche planifiée applique l'échéance (US-240).
 */
export function SectionSchedule({ id, publishAt, unpublishAt, disabled }: Props) {
  const initial = { start: toDate(publishAt), end: toDate(unpublishAt) };
  const [state, setState] = useState<ScheduleState>({ ...initial, valid: true, error: null });
  const [errors, setErrors] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();
  const hasSchedule = Boolean(publishAt || unpublishAt);
  const changed = (state.start?.getTime() ?? null) !== (initial.start?.getTime() ?? null) || (state.end?.getTime() ?? null) !== (initial.end?.getTime() ?? null);
  const empty = !state.start && !state.end;

  function save() {
    startTransition(async () => {
      const result = await scheduleSection({ id, publishAt: state.start?.toISOString() ?? null, unpublishAt: state.end?.toISOString() ?? null });
      if (result.ok) {
        setErrors([]);
        toast.success(t.scheduled);
      } else {
        setErrors(Object.values(result.error.fieldErrors ?? {}).flat().length ? Object.values(result.error.fieldErrors ?? {}).flat() : [result.error.message]);
      }
    });
  }

  function clear() {
    startTransition(async () => {
      const result = await clearSectionSchedule({ id });
      if (result.ok) {
        setErrors([]);
        setState({ start: null, end: null, valid: true, error: null });
        toast.success(t.scheduleCleared);
      } else toast.error(result.error.message);
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-muted-foreground">{t.scheduleIntro}</p>
      <div className="flex flex-col gap-1 rounded-md border border-border bg-surface px-4 py-3 text-sm">
        {hasSchedule ? (
          <>
            {publishAt && <p className="flex items-center gap-2 text-foreground"><CalendarClock className="size-4 text-accent-text" aria-hidden />{t.scheduleCurrent(t.schedulePublish, formatDateTime(publishAt))}</p>}
            {unpublishAt && <p className="flex items-center gap-2 text-foreground"><CalendarClock className="size-4 text-warning" aria-hidden />{t.scheduleCurrent(t.scheduleUnpublish, formatDateTime(unpublishAt))}</p>}
          </>
        ) : (
          <p className="text-muted-foreground">{t.scheduleNone}</p>
        )}
      </div>
      <AfxSchedulePicker
        key={`${publishAt}|${unpublishAt}`}
        value={initial}
        onChange={(next) => {
          setState(next);
          setErrors([]);
        }}
        startLabel={t.publishAt}
        endLabel={t.unpublishAt}
        disabled={disabled || pending}
      />
      {errors.length > 0 && (
        <ul role="alert" className="flex flex-col gap-1 text-xs text-destructive">
          {[...new Set(errors)].map((e) => <li key={e}>{e}</li>)}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" onClick={save} disabled={disabled || pending || !state.valid || !changed || empty}>
          {t.scheduleSave}
        </Button>
        {hasSchedule && (
          <Button type="button" variant="ghost" size="sm" onClick={clear} disabled={disabled || pending}>
            {t.scheduleClear}
          </Button>
        )}
      </div>
    </div>
  );
}

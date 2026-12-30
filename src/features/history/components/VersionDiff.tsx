import { ImageOff, Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/core/utils/cn';
import { formatDateTime } from '@/core/utils/dates';
import { MediaThumb } from '@/features/media/components/MediaThumb';
import { historyCopy } from '../copy';
import type { MediaThumb as Thumb, VersionComparison } from '../queries';
import { formatValue, wordDiff, type EntityChange, type FieldChange } from '../rules';

const kindTone: Record<EntityChange['kind'], string> = {
  added: 'bg-success/10 text-success',
  removed: 'bg-destructive/10 text-destructive',
  changed: 'bg-surface-3 text-muted-foreground',
};
const kindLabel: Record<EntityChange['kind'], string> = { added: historyCopy.added, removed: historyCopy.removed, changed: historyCopy.changed };

/** Colonne « avant » (suppressions en rouge) ou « après » (ajouts en vert) — US-231 CA2. */
function Side({ side, version, children }: { side: 'before' | 'after'; version: number; children: ReactNode }) {
  const before = side === 'before';
  return (
    <div className={cn('min-w-0 rounded-md border-l-2 p-3', before ? 'border-destructive bg-destructive/5' : 'border-success bg-success/5')}>
      <p className={cn('mb-1.5 font-mono text-[11px]', before ? 'text-destructive' : 'text-success')}>
        <span aria-hidden>{before ? '− ' : '+ '}</span>
        <span className="sr-only">{before ? historyCopy.before : historyCopy.after} </span>v{version}
      </p>
      <div className="text-sm break-words whitespace-pre-wrap text-foreground">{children}</div>
    </div>
  );
}

function FieldValues({ field, from, to }: { field: FieldChange; from: number; to: number }) {
  const segments = typeof field.before === 'string' && typeof field.after === 'string' ? wordDiff(field.before, field.after) : null;
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <Side side="before" version={from}>
        {segments
          ? segments.filter((s) => s.type !== 'added').map((s, i) =>
              s.type === 'removed' ? (
                <del key={i} className="rounded-sm bg-destructive/15 text-destructive">{s.text}</del>
              ) : (
                <span key={i}>{s.text}</span>
              ),
            )
          : formatValue(field.before)}
      </Side>
      <Side side="after" version={to}>
        {segments
          ? segments.filter((s) => s.type !== 'removed').map((s, i) =>
              s.type === 'added' ? (
                <ins key={i} className="rounded-sm bg-success/15 text-success no-underline">{s.text}</ins>
              ) : (
                <span key={i}>{s.text}</span>
              ),
            )
          : formatValue(field.after)}
      </Side>
    </div>
  );
}

function Thumbs({ ids, media }: { ids: string[]; media: Record<string, Thumb | null> }) {
  if (!ids.length) return <p className="text-xs text-muted-foreground">{historyCopy.noMedia}</p>;
  return (
    <ul className="grid grid-cols-2 gap-2">
      {ids.map((id, i) => {
        const m = media[id];
        return (
          <li key={`${id}-${i}`} className="flex min-w-0 flex-col gap-1">
            {m ? (
              <MediaThumb type={m.type} thumbUrl={m.url} alt={m.alt || m.name} sizes="160px" />
            ) : (
              <span className="flex aspect-video items-center justify-center rounded bg-surface-2">
                <ImageOff className="size-6 text-muted-foreground" aria-hidden />
              </span>
            )}
            <span className="truncate text-[11px] text-muted-foreground">{m ? m.name || historyCopy.mediaFile : historyCopy.mediaDeleted}</span>
          </li>
        );
      })}
    </ul>
  );
}

function ChangeBlock({ change, from, to, media }: { change: EntityChange; from: number; to: number; media: Record<string, Thumb | null> }) {
  return (
    <section className="flex flex-col gap-3 border-t border-border pt-4 first:border-t-0 first:pt-0">
      <h4 className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
        {change.label}
        <span className={cn('inline-flex h-5 items-center rounded-full px-2 font-mono text-[10.5px] tracking-wider uppercase', kindTone[change.kind])}>{kindLabel[change.kind]}</span>
      </h4>
      {change.fields.map((f) => (
        <div key={f.path} className="flex flex-col gap-1.5">
          <p className="text-xs text-muted-foreground">{f.label}</p>
          <FieldValues field={f} from={from} to={to} />
        </div>
      ))}
      {change.media.map((m) => (
        <div key={m.path} className="flex flex-col gap-1.5">
          <p className="text-xs text-muted-foreground">{m.label}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Side side="before" version={from}><Thumbs ids={m.before} media={media} /></Side>
            <Side side="after" version={to}><Thumbs ids={m.after} media={media} /></Side>
          </div>
        </div>
      ))}
    </section>
  );
}

/**
 * US-231 : comparaison côte à côte, champ par champ, de la version choisie et de la version en ligne
 * (ou, pour la version en ligne, de ce qu'elle a changé). Ajouts en vert, suppressions en rouge,
 * médias en vignettes avant / après. `actions` reçoit le bouton de restauration.
 */
export function VersionDiff({ comparison, actions }: { comparison: VersionComparison; actions?: ReactNode }) {
  const { from, to, diff, media, isCurrent, selected } = comparison;
  return (
    <article className="flex flex-col rounded-md border border-border">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-foreground">
            {from ? historyCopy.compareTitle(from.id, to.id, comparison.toIsCurrent) : historyCopy.firstVersionTitle(selected.id)}
          </h3>
          <p className="text-xs text-muted-foreground">
            {historyCopy.version(selected.id)} · {formatDateTime(selected.createdAt)} · {selected.author} — {selected.summary}
          </p>
        </div>
        {actions}
      </header>
      <div className="flex flex-col gap-5 px-5 py-5">
        {!from || !diff ? (
          <p className="text-sm text-muted-foreground">{historyCopy.firstVersionIntro}</p>
        ) : diff.changes.length ? (
          diff.changes.map((c) => <ChangeBlock key={`${c.collection}:${c.id}`} change={c} from={from.id} to={to.id} media={media} />)
        ) : (
          <p className="text-sm text-muted-foreground">{historyCopy.noDiff}</p>
        )}
        {!isCurrent && (
          <p className="flex items-start gap-2 rounded-md border border-border bg-surface-2 px-3 py-2.5 text-sm text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            {historyCopy.restoreInfo(selected.id)}
          </p>
        )}
      </div>
    </article>
  );
}

import Link from 'next/link';
import { cn } from '@/core/utils/cn';
import { calendarCopy } from '../copy';
import type { CalendarEvent, EventType } from '../rules';

/** Couleur par type d'événement (US-150 CA1) — tokens du thème uniquement. */
export const eventTone: Record<EventType, { chip: string; dot: string }> = {
  promo: { chip: 'border-warning/40 bg-warning/10 text-warning', dot: 'bg-warning' },
  content: { chip: 'border-primary/40 bg-primary/10 text-accent-text', dot: 'bg-primary' },
  theme: { chip: 'border-success/40 bg-success/10 text-success', dot: 'bg-success' },
};

const markSymbol: Partial<Record<CalendarEvent['mark'], string>> = { start: '▶', end: '■' };

type Props = { event: CalendarEvent; canOpen: boolean };

/**
 * Événement du calendrier : ▶ début / ■ fin de campagne, heure d'une publication programmée (US-150 CA2).
 * Cliquable seulement si le rôle peut modifier son domaine ; sinon visible mais inerte (US-152 CA2).
 */
export function EventChip({ event, canOpen }: Props) {
  const symbol = markSymbol[event.mark];
  const body = (
    <>
      {symbol && (
        <span aria-hidden className="shrink-0">
          {symbol}
        </span>
      )}
      {event.time && <span className="shrink-0 font-mono text-[10.5px] tabular-nums opacity-80">{event.time}</span>}
      <span className="truncate">{event.label}</span>
      <span className="sr-only">
        {' '}
        · {calendarCopy.typeBadges[event.type]}
        {symbol ? ` · ${event.mark === 'start' ? calendarCopy.start : calendarCopy.end}` : ''}
      </span>
    </>
  );
  const cls = cn('flex w-full min-w-0 items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] leading-tight', eventTone[event.type].chip);

  if (!canOpen) {
    return (
      <span className={cn(cls, 'cursor-default opacity-75')} title={calendarCopy.locked} data-locked>
        {body}
      </span>
    );
  }
  return (
    <Link href={event.href} className={cn(cls, 'hover:brightness-125 focus-visible:outline-2 focus-visible:outline-primary')} title={event.label}>
      {body}
    </Link>
  );
}

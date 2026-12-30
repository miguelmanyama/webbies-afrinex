'use client';
import { Archive, CheckCheck, Mail, Phone } from 'lucide-react';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { cn } from '@/core/utils/cn';
import { formatDate, formatTime } from '@/core/utils/dates';
import type { RequestStatus } from '@/generated/prisma/enums';
import { setRequestStatus } from '../inbox-actions';
import { inboxCopy } from '../inbox-copy';
import { allowedTransitions, mailtoHref, telHref } from '../inbox-schema';
import type { RequestDetail as Detail } from '../queries';

const statusTone: Record<RequestStatus, string> = {
  NEW: 'bg-primary/10 text-accent-text',
  HANDLED: 'bg-success/10 text-success',
  ARCHIVED: 'bg-surface-3 text-muted-foreground',
};

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  return (
    <span className={cn('inline-flex h-5 items-center gap-1.5 rounded-full px-2 font-mono text-[10.5px] tracking-wider uppercase', statusTone[status])}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {inboxCopy.status[status]}
    </span>
  );
}

/**
 * US-161 : nom, entreprise, date et heure, email et téléphone cliquables, message intégral, statut ;
 * US-164 : « Répondre » (objet imposé) et « Appeler » (masqué sans numéro) ; US-162 / US-163 : statuts.
 */
export function RequestDetail({ request }: { request: Detail }) {
  const [pending, startTransition] = useTransition();
  const transitions = allowedTransitions(request.status);

  function change(status: 'HANDLED' | 'ARCHIVED') {
    startTransition(async () => {
      const result = await setRequestStatus({ id: request.id, status });
      if (result.ok) toast.success(status === 'HANDLED' ? inboxCopy.handled : inboxCopy.archived);
      else toast.error(result.error.message);
    });
  }

  return (
    <article className="flex flex-col gap-6 rounded-md border border-border bg-surface p-5" aria-labelledby="request-title">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="request-title" className="text-xl font-semibold text-foreground">
            {request.name}
          </h2>
          <p className="text-sm text-muted-foreground">{inboxCopy.received(request.company, formatDate(request.createdAt), formatTime(request.createdAt))}</p>
        </div>
        <RequestStatusBadge status={request.status} />
      </header>

      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted-foreground">{inboxCopy.email}</dt>
          <dd>
            <a href={`mailto:${request.email}`} className="break-all text-accent-text hover:underline">
              {request.email}
            </a>
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">{inboxCopy.phone}</dt>
          <dd>
            {request.phone ? (
              <a href={telHref(request.phone)} className="text-accent-text hover:underline">
                {request.phone}
              </a>
            ) : (
              <span className="text-muted-foreground">{inboxCopy.noPhone}</span>
            )}
          </dd>
        </div>
      </dl>

      <div>
        <p className="mb-2 text-xs text-muted-foreground">{inboxCopy.message}</p>
        <blockquote className="rounded-md border-l-2 border-primary bg-surface-2 px-4 py-3 text-[15px] leading-relaxed whitespace-pre-line text-foreground">
          {request.message}
        </blockquote>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
        <Button asChild size="sm" variant="secondary">
          <a href={mailtoHref(request.email)}>
            <Mail aria-hidden />
            {inboxCopy.reply}
          </a>
        </Button>
        {request.phone && (
          <Button asChild size="sm" variant="secondary">
            <a href={telHref(request.phone)}>
              <Phone aria-hidden />
              {inboxCopy.call}
            </a>
          </Button>
        )}
        <div className="ml-auto flex gap-2">
          {transitions.includes('ARCHIVED') && (
            <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => change('ARCHIVED')}>
              <Archive aria-hidden />
              {inboxCopy.archive}
            </Button>
          )}
          {transitions.includes('HANDLED') && (
            <Button type="button" size="sm" disabled={pending} onClick={() => change('HANDLED')}>
              <CheckCheck aria-hidden />
              {inboxCopy.markHandled}
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}

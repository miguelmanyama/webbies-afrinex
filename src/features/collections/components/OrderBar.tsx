'use client';
import { ArrowDownUp, Send, Undo2 } from 'lucide-react';
import { useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { discardChange, publishOne } from '@/features/preview/actions';
import { reportPublish, reportResult } from '@/features/preview/feedback';
import { collectionsCopy } from '../copy';
import type { CollectionKind } from '../schema';

/**
 * Ordre en brouillon d'une collection (US-093 CA4, US-107 CA2) : signalé tant qu'il n'est pas publié,
 * avec « Publier l'ordre » (cible `Order`, une version) et le retour à l'ordre publié.
 */
export function OrderBar({ type, pending }: { type: CollectionKind; pending: boolean }) {
  const [busy, startTransition] = useTransition();
  if (!pending) return null;
  const target = { type: 'Order' as const, id: type };
  return (
    <div role="status" className="mb-4 flex flex-wrap items-center gap-3 rounded-md border border-warning/30 bg-warning/5 px-4 py-2.5 text-sm">
      <ArrowDownUp className="size-4 text-warning" aria-hidden />
      <p className="flex-1 text-foreground">{collectionsCopy.orderPending}</p>
      <Button
        type="button"
        variant="ghost"
        size="xs"
        disabled={busy}
        onClick={() => startTransition(async () => void reportResult(await discardChange(target), collectionsCopy.orderDiscarded))}
      >
        <Undo2 aria-hidden />
        {collectionsCopy.discardOrder}
      </Button>
      <Button type="button" size="xs" disabled={busy} onClick={() => startTransition(async () => void reportPublish(await publishOne(target)))}>
        <Send aria-hidden />
        {collectionsCopy.publishOrder}
      </Button>
    </div>
  );
}

'use client';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { AfxConfirmDialog } from '@/components/cms/AfxConfirmDialog';
import { Button } from '@/components/ui/button';
import { restoreVersion } from '../actions';
import { historyCopy } from '../copy';
import { versionHref } from '../rules';

type Missing = Array<{ id: string; name: string }>;
type Props = { versionId: number; missingMedia: Missing };

const missingOf = (details: Record<string, unknown> | undefined): Missing | null =>
  Array.isArray(details?.missing) ? (details.missing as Missing) : null;

/**
 * US-232 : « Restaurer » demande une confirmation (CA1). Bloqué, avec la liste des médias manquants,
 * si un média de la version a été supprimé. Après succès, la nouvelle version s'ouvre dans la liste.
 */
export function RestoreButton({ versionId, missingMedia }: Props) {
  const router = useRouter();
  const [missing, setMissing] = useState<Missing>(missingMedia);

  async function confirm() {
    const result = await restoreVersion({ versionId });
    if (result.ok) {
      const { versionId: created, overBudget } = result.data;
      if (overBudget) toast.warning(historyCopy.restoredOverBudget(created));
      else toast.success(historyCopy.restored(created));
      router.push(versionHref(created), { scroll: false });
      return true;
    }
    const list = missingOf(result.error.details);
    if (list) setMissing(list);
    else toast.error(result.error.message);
    return true;
  }

  if (missing.length) {
    return (
      <div role="alert" className="w-full rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-foreground">
        <p className="flex items-center gap-2 font-semibold text-destructive">
          <AlertTriangle className="size-4" aria-hidden />
          {historyCopy.missingMediaTitle}
        </p>
        <p className="mt-1 text-muted-foreground">{historyCopy.missingMediaIntro}</p>
        <ul className="mt-1.5 list-disc pl-5">
          {missing.map((m) => (
            <li key={m.id} className="break-all">{m.name}</li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <AfxConfirmDialog
      title={historyCopy.restoreTitle(versionId)}
      description={historyCopy.restoreDescription}
      confirmLabel={historyCopy.restoreConfirm}
      onConfirm={confirm}
      trigger={
        <Button size="sm">
          <RotateCcw aria-hidden />
          {historyCopy.restore(versionId)}
        </Button>
      }
    />
  );
}

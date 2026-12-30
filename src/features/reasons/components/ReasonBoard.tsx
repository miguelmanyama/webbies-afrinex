'use client';
import { Plus, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { AfxEmptyState } from '@/components/cms/AfxEmptyState';
import { AfxField, AfxTextArea, AfxTextField } from '@/components/cms/AfxField';
import { AfxSortableList } from '@/components/cms/AfxSortableList';
import { Button } from '@/components/ui/button';
import { reorderCollection } from '@/features/collections/actions';
import { IconPicker } from '@/features/collections/components/IconPicker';
import { ItemSheet, useItemSave } from '@/features/collections/components/ItemSheet';
import { ItemStatus } from '@/features/collections/components/ItemStatus';
import { OrderBar } from '@/features/collections/components/OrderBar';
import { NEW_ITEM, useSelection } from '@/features/collections/components/use-selection';
import { collectionsCopy } from '@/features/collections/copy';
import { issuesToErrors } from '@/features/collections/form-errors';
import { SiteIcon } from '@/features/site/icons';
import { saveReason } from '../actions';
import { reasonsCopy } from '../copy';
import type { ReasonRow, ReasonValues } from '../queries';
import { canAddReason, canDeleteReason, REASON_LIMITS, reasonFormSchema } from '../schema';

const emptyValues: ReasonValues = { icon: 'sparkles', title: '', text: '' };
const num = (i: number) => String(i + 1).padStart(2, '0');

function ReasonEditor({ row, index, activeCount, onClose }: { row: ReasonRow | null; index: number; activeCount: number; onClose: () => void }) {
  const formId = 'reason-form';
  const [values, setValues] = useState<ReasonValues>(row?.values ?? emptyValues);
  const { pending, errors, setErrors, submit } = useItemSave('Reason', () => onClose());
  const set = <K extends keyof ReasonValues>(key: K, value: ReasonValues[K]) => setValues((v) => ({ ...v, [key]: value }));

  function run(publish: boolean) {
    const parsed = reasonFormSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(issuesToErrors(parsed.error.issues));
      toast.error('Certains champs sont invalides');
      return;
    }
    submit(() => saveReason({ ...parsed.data, id: row?.id }), { publish });
  }

  return (
    <ItemSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={row ? reasonsCopy.editTitle(index + 1) : reasonsCopy.newTitle}
      type="Reason"
      state={row}
      label={row?.values.title ?? ''}
      formId={formId}
      pending={pending}
      onPublish={() => run(true)}
      // US-106 CA2 : suppression impossible à 3 arguments (vérifié aussi côté serveur).
      deleteBlockedReason={row && !row.pendingDelete && !canDeleteReason(activeCount) ? reasonsCopy.minReached : null}
    >
      <form
        id={formId}
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          run(false);
        }}
      >
        <AfxField id={`${formId}-icon`} label={collectionsCopy.icon} hint={collectionsCopy.iconHint} error={errors.icon} required>
          <IconPicker id={`${formId}-icon`} value={values.icon} onChange={(name) => set('icon', name)} invalid={Boolean(errors.icon)} />
        </AfxField>
        <AfxTextField
          id={`${formId}-title`}
          label={reasonsCopy.titleField}
          required
          value={values.title}
          maxLength={REASON_LIMITS.title}
          count={{ value: values.title.length, max: REASON_LIMITS.title }}
          error={errors.title}
          onChange={(e) => set('title', e.target.value)}
        />
        <AfxTextArea
          id={`${formId}-text`}
          label={reasonsCopy.text}
          required
          rows={3}
          value={values.text}
          count={{ value: values.text.length, max: REASON_LIMITS.text }}
          error={errors.text}
          onChange={(e) => set('text', e.target.value)}
        />
      </form>
    </ItemSheet>
  );
}

/** Arguments (US-104 → US-107) — wireframe 03, écran 8 : compteur, ajout bloqué à 6, suppression bloquée à 3. */
export function ReasonBoard({
  rows,
  orderPending,
  activeCount,
  initialSelected,
}: {
  rows: ReasonRow[];
  orderPending: boolean;
  activeCount: number;
  initialSelected: string | null;
}) {
  const { selected, select, isNew } = useSelection('argument', initialSelected);
  const index = rows.findIndex((r) => r.id === selected);
  const canAdd = canAddReason(activeCount);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono text-xs text-muted-foreground" aria-live="polite">
          {reasonsCopy.counter(activeCount)}
        </p>
        <span title={canAdd ? undefined : reasonsCopy.maxReached}>
          <Button onClick={() => select(NEW_ITEM)} disabled={!canAdd}>
            <Plus aria-hidden />
            {reasonsCopy.add}
          </Button>
        </span>
      </div>
      <OrderBar type="Reason" pending={orderPending} />
      {rows.length === 0 ? (
        <AfxEmptyState icon={Sparkles} title={reasonsCopy.emptyTitle} description={reasonsCopy.emptyIntro} />
      ) : (
        <AfxSortableList
          aria-label={reasonsCopy.listLabel}
          items={rows}
          getLabel={(r) => r.values.title}
          onReorder={async (ids) => {
            const result = await reorderCollection({ type: 'Reason', ids });
            if (!result.ok) toast.error(result.error.message);
            return result.ok;
          }}
          renderItem={(r, i) => (
            <button
              type="button"
              onClick={() => select(r.id)}
              className="flex w-full items-center gap-3 rounded text-left hover:bg-surface-2/60"
              aria-current={selected === r.id ? 'true' : undefined}
            >
              {/* US-107 CA1 : numéro mis à jour après le dépôt. */}
              <span className="w-6 font-mono text-xs text-subtle-foreground tabular-nums">{num(i)}</span>
              <SiteIcon name={r.values.icon} className="size-5 shrink-0 text-accent-text" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-foreground">{r.values.title}</span>
                <span className="block truncate text-xs text-muted-foreground">{r.values.text}</span>
              </span>
              <ItemStatus state={r} className="justify-end" />
            </button>
          )}
        />
      )}
      {(isNew || index >= 0) && (
        <ReasonEditor key={selected ?? ''} row={isNew ? null : rows[index]} index={isNew ? rows.length : index} activeCount={activeCount} onClose={() => select(null)} />
      )}
    </>
  );
}

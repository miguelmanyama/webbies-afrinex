'use client';
import { Handshake, Plus } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';
import { toast } from 'sonner';
import { AfxEmptyState } from '@/components/cms/AfxEmptyState';
import { AfxTextField } from '@/components/cms/AfxField';
import type { MediaPickerItem } from '@/components/cms/AfxMediaPicker';
import { AfxSortableList } from '@/components/cms/AfxSortableList';
import { Button } from '@/components/ui/button';
import { reorderCollection } from '@/features/collections/actions';
import { ItemSheet, useItemSave } from '@/features/collections/components/ItemSheet';
import { ItemStatus } from '@/features/collections/components/ItemStatus';
import { OrderBar } from '@/features/collections/components/OrderBar';
import { NEW_ITEM, useSelection } from '@/features/collections/components/use-selection';
import { issuesToErrors } from '@/features/collections/form-errors';
import { MediaField } from '@/features/media/components/MediaField';
import { savePartner } from '../actions';
import { partnersCopy } from '../copy';
import type { PartnerRow, PartnerValues } from '../queries';
import { PARTNER_LIMITS, partnerFormSchema } from '../schema';

const emptyValues: PartnerValues = { name: '', url: '', logoId: '' };

function PartnerEditor({ row, onClose }: { row: PartnerRow | null; onClose: () => void }) {
  const formId = 'partner-form';
  const [values, setValues] = useState<PartnerValues>(row?.values ?? emptyValues);
  const [logo, setLogo] = useState<MediaPickerItem | null>(row?.logo ?? null);
  const { pending, errors, setErrors, submit } = useItemSave('Partner', () => onClose());
  const set = <K extends keyof PartnerValues>(key: K, value: PartnerValues[K]) => setValues((v) => ({ ...v, [key]: value }));

  function run(publish: boolean) {
    const parsed = partnerFormSchema.safeParse(values); // US-101 CA2 : mêmes validations que l'ajout
    if (!parsed.success) {
      setErrors(issuesToErrors(parsed.error.issues));
      toast.error('Certains champs sont invalides');
      return;
    }
    submit(() => savePartner({ ...values, id: row?.id }), { publish });
  }

  return (
    <ItemSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={row ? partnersCopy.editTitle(row.values.name) : partnersCopy.newTitle}
      type="Partner"
      state={row}
      label={row?.values.name ?? ''}
      formId={formId}
      pending={pending}
      onPublish={() => run(true)}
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
        <AfxTextField
          id={`${formId}-name`}
          label={partnersCopy.name}
          required
          value={values.name}
          maxLength={PARTNER_LIMITS.name}
          count={{ value: values.name.length, max: PARTNER_LIMITS.name }}
          error={errors.name}
          onChange={(e) => set('name', e.target.value)}
        />
        <AfxTextField
          id={`${formId}-url`}
          label={partnersCopy.link}
          type="url"
          inputMode="url"
          placeholder="https://"
          value={values.url}
          hint={partnersCopy.linkHint}
          error={errors.url}
          onChange={(e) => set('url', e.target.value)}
        />
        <MediaField
          id={`${formId}-logo`}
          label={partnersCopy.logo}
          value={values.logoId || null}
          selected={logo}
          onChange={(item) => {
            setLogo(item);
            set('logoId', item?.id ?? '');
          }}
          types={['ICON', 'IMAGE']}
          uploadKind={['ICON', 'IMAGE']}
          hint={partnersCopy.logoHint}
          required
          error={errors.logoId}
        />
      </form>
    </ItemSheet>
  );
}

/** Partenaires (US-100 → US-103) — wireframe 03, écran 7 : l'ordre de la liste est celui du site (US-103 CA2). */
export function PartnerBoard({ rows, orderPending, initialSelected }: { rows: PartnerRow[]; orderPending: boolean; initialSelected: string | null }) {
  const { selected, select, isNew } = useSelection('partenaire', initialSelected);
  const current = rows.find((r) => r.id === selected) ?? null;

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => select(NEW_ITEM)}>
          <Plus aria-hidden />
          {partnersCopy.add}
        </Button>
      </div>
      <OrderBar type="Partner" pending={orderPending} />
      {rows.length === 0 ? (
        <AfxEmptyState icon={Handshake} title={partnersCopy.emptyTitle} description={partnersCopy.emptyIntro} />
      ) : (
        <AfxSortableList
          aria-label={partnersCopy.listLabel}
          items={rows}
          getLabel={(r) => r.values.name}
          onReorder={async (ids) => {
            const result = await reorderCollection({ type: 'Partner', ids });
            if (!result.ok) toast.error(result.error.message);
            return result.ok;
          }}
          renderItem={(r) => (
            <button
              type="button"
              onClick={() => select(r.id)}
              className="flex w-full items-center gap-3 rounded text-left hover:bg-surface-2/60"
              aria-current={selected === r.id ? 'true' : undefined}
            >
              <span className="relative flex h-10 w-20 shrink-0 items-center justify-center overflow-hidden rounded bg-surface-2">
                {r.logo?.thumbUrl && <Image src={r.logo.thumbUrl} alt="" fill sizes="80px" className="object-contain p-1.5 grayscale" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold tracking-wide text-foreground uppercase">{r.values.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{r.values.url ? r.values.url.replace(/^https:\/\//, '') : partnersCopy.noLink}</span>
              </span>
              <ItemStatus state={r} className="justify-end" />
            </button>
          )}
        />
      )}
      {(isNew || current) && <PartnerEditor key={selected ?? ''} row={isNew ? null : current} onClose={() => select(null)} />}
    </>
  );
}

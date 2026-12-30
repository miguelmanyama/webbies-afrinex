'use client';
import { Package, Plus } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';
import { toast } from 'sonner';
import { AfxEmptyState } from '@/components/cms/AfxEmptyState';
import type { MediaPickerItem } from '@/components/cms/AfxMediaPicker';
import { AfxSortableList } from '@/components/cms/AfxSortableList';
import { Button } from '@/components/ui/button';
import { reorderCollection } from '@/features/collections/actions';
import { ItemSheet, useItemSave } from '@/features/collections/components/ItemSheet';
import { ItemStatus } from '@/features/collections/components/ItemStatus';
import { OrderBar } from '@/features/collections/components/OrderBar';
import { NEW_ITEM, useSelection } from '@/features/collections/components/use-selection';
import { issuesToErrors } from '@/features/collections/form-errors';
import { saveProduct } from '../actions';
import { productsCopy } from '../copy';
import type { ProductRow, ProductValues } from '../queries';
import { productFormSchema } from '../schema';
import { ProductForm } from './ProductForm';

const emptyValues: ProductValues = { name: '', description: '', icon: 'package', mediaId: '' };

/** Éditeur d'un produit (créé avec `key` = identifiant : l'état repart du produit choisi). */
function ProductEditor({ row, onClose }: { row: ProductRow | null; onClose: () => void }) {
  const formId = 'product-form';
  const [values, setValues] = useState<ProductValues>(row?.values ?? emptyValues);
  const [media, setMedia] = useState<MediaPickerItem | null>(row?.media ?? null);
  const { pending, errors, setErrors, submit } = useItemSave('Product', () => onClose());

  function run(publish: boolean) {
    // Mêmes règles que le serveur (schéma partagé) : erreurs affichées sans aller-retour.
    const parsed = productFormSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(issuesToErrors(parsed.error.issues));
      toast.error('Certains champs sont invalides');
      return;
    }
    submit(() => saveProduct({ ...parsed.data, id: row?.id }), { publish });
  }

  return (
    <ItemSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={row ? productsCopy.editTitle(row.values.name) : productsCopy.newTitle}
      type="Product"
      state={row}
      label={row?.values.name ?? ''}
      formId={formId}
      pending={pending}
      onPublish={() => run(true)}
    >
      <ProductForm
        formId={formId}
        values={values}
        onChange={setValues}
        media={media}
        onMediaChange={setMedia}
        badge={row?.badge ?? null}
        errors={errors}
        onSubmit={() => run(false)}
      />
    </ItemSheet>
  );
}

/** Liste réordonnable (US-093) et panneau d'édition (US-090, US-091, US-092) — wireframe 03, écran 5. */
export function ProductBoard({ rows, orderPending, initialSelected }: { rows: ProductRow[]; orderPending: boolean; initialSelected: string | null }) {
  const { selected, select, isNew } = useSelection('produit', initialSelected);
  const current = rows.find((r) => r.id === selected) ?? null;

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => select(NEW_ITEM)}>
          <Plus aria-hidden />
          {productsCopy.add}
        </Button>
      </div>
      <OrderBar type="Product" pending={orderPending} />
      {rows.length === 0 ? (
        <AfxEmptyState icon={Package} title={productsCopy.emptyTitle} description={productsCopy.emptyIntro} />
      ) : (
        <AfxSortableList
          aria-label={productsCopy.listLabel}
          items={rows}
          getLabel={(r) => r.values.name}
          onReorder={async (ids) => {
            const result = await reorderCollection({ type: 'Product', ids });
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
              <span className="relative size-10 shrink-0 overflow-hidden rounded bg-surface-2">
                {r.media?.thumbUrl && <Image src={r.media.thumbUrl} alt="" fill sizes="40px" className="object-cover" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-foreground">{r.values.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{r.values.description}</span>
              </span>
              {r.badge && (
                <span className="hidden rounded-full border border-accent-text/40 px-2 py-0.5 text-xs text-accent-text sm:inline">
                  {productsCopy.badgeLabels[r.badge.kind]}
                </span>
              )}
              <ItemStatus state={r} className="justify-end" />
            </button>
          )}
        />
      )}
      {(isNew || current) && <ProductEditor key={selected ?? ''} row={isNew ? null : current} onClose={() => select(null)} />}
    </>
  );
}

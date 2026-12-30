'use client';
import { Megaphone } from 'lucide-react';
import Link from 'next/link';
import { AfxField, AfxTextArea, AfxTextField } from '@/components/cms/AfxField';
import type { MediaPickerItem } from '@/components/cms/AfxMediaPicker';
import { cmsRoutes } from '@/config/routes';
import { formatDayMonth } from '@/core/utils/dates';
import { IconPicker } from '@/features/collections/components/IconPicker';
import type { FieldErrors } from '@/features/collections/components/ItemSheet';
import { collectionsCopy } from '@/features/collections/copy';
import { MediaField } from '@/features/media/components/MediaField';
import { productsCopy } from '../copy';
import type { ProductBadgeInfo, ProductValues } from '../queries';
import { PRODUCT_LIMITS } from '../schema';

type Props = {
  formId: string;
  values: ProductValues;
  onChange: (values: ProductValues) => void;
  media: MediaPickerItem | null;
  onMediaChange: (item: MediaPickerItem | null) => void;
  badge: ProductBadgeInfo | null;
  errors: FieldErrors;
  onSubmit: () => void;
};

/** Formulaire produit (US-090 CA1, US-091) : nom, description courte, icône, visuel ; badge de campagne en lecture. */
export function ProductForm({ formId, values, onChange, media, onMediaChange, badge, errors, onSubmit }: Props) {
  const set = <K extends keyof ProductValues>(key: K, value: ProductValues[K]) => onChange({ ...values, [key]: value });

  return (
    <form
      id={formId}
      className="flex flex-col gap-5"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <AfxTextField
        id={`${formId}-name`}
        label={productsCopy.name}
        required
        value={values.name}
        maxLength={PRODUCT_LIMITS.name}
        count={{ value: values.name.length, max: PRODUCT_LIMITS.name }}
        error={errors.name}
        onChange={(e) => set('name', e.target.value)}
      />
      <AfxTextArea
        id={`${formId}-description`}
        label={productsCopy.descriptionField}
        required
        rows={3}
        value={values.description}
        count={{ value: values.description.length, max: PRODUCT_LIMITS.description }}
        error={errors.description}
        onChange={(e) => set('description', e.target.value)}
      />
      <AfxField id={`${formId}-icon`} label={collectionsCopy.icon} hint={collectionsCopy.iconHint} error={errors.icon} required>
        <IconPicker id={`${formId}-icon`} value={values.icon} onChange={(name) => set('icon', name)} invalid={Boolean(errors.icon)} />
      </AfxField>
      <MediaField
        id={`${formId}-media`}
        label={productsCopy.visual}
        value={values.mediaId || null}
        selected={media}
        onChange={(item) => {
          onMediaChange(item);
          set('mediaId', item?.id ?? '');
        }}
        types={['IMAGE']}
        uploadKind="IMAGE"
        required
        error={errors.mediaId}
      />

      {badge && (
        // US-091 CA3, CA4 : badge défini par la campagne, non modifiable ici.
        <div className="flex gap-3 rounded-md border border-border bg-surface-2 px-3 py-2.5 text-sm">
          <Megaphone className="mt-0.5 size-4 shrink-0 text-accent-text" aria-hidden />
          <p className="flex-1 text-muted-foreground">
            {productsCopy.badgeInfo(productsCopy.badgeLabels[badge.kind], badge.campaignName, formatDayMonth(badge.endsAt))}{' '}
            <Link href={`${cmsRoutes.campaigns}?campagne=${badge.campaignId}`} className="font-semibold text-foreground underline underline-offset-2">
              {productsCopy.manage}
            </Link>
          </p>
        </div>
      )}
    </form>
  );
}

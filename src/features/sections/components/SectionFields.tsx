'use client';
import { Plus, X } from 'lucide-react';
import { AfxField, AfxTextArea, AfxTextField } from '@/components/cms/AfxField';
import type { MediaPickerItem } from '@/components/cms/AfxMediaPicker';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { UploadKind } from '@/config/budgets';
import { MediaField } from '@/features/media/components/MediaField';
import type { MediaType, SectionKind } from '@/generated/prisma/enums';
import { sectionsCopy as t } from '../copy';
import { collectionPageOf, ITEM_BOUNDS, kindsWithoutMedia, SECTION_LIMITS as L } from '../rules';

/**
 * Champs propres à chaque type de section (US-081 CA1) : textes dans l'onglet « Contenu »,
 * médias dans l'onglet « Médias » (US-082). Le formulaire manipule le JSON de la section
 * par chemins (« items.0.title ») ; les erreurs zod du serveur sont rattachées au même chemin.
 */
export type FormApi = {
  /** Préfixe des identifiants HTML. */
  idBase: string;
  get: (path: string) => unknown;
  set: (path: string, value: unknown) => void;
  error: (path: string) => string | undefined;
  media: Record<string, MediaPickerItem>;
  rememberMedia: (item: MediaPickerItem) => void;
  disabled?: boolean;
};

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const domId = (f: FormApi, path: string) => `${f.idBase}-${path.replace(/\./g, '-')}`;

// ── Champs élémentaires ──────────────────────────────────────────────

type TextProps = { f: FormApi; path: string; label: string; max: number; required?: boolean; rich?: boolean; multiline?: boolean; hint?: string; rows?: number };

function Text({ f, path, label, max, required, rich, multiline, hint, rows }: TextProps) {
  const value = str(f.get(path));
  const common = {
    id: domId(f, path),
    label,
    required,
    error: f.error(path),
    hint: rich ? (hint ? `${hint} · ${t.richHint}` : t.richHint) : hint,
    count: { value: value.length, max },
    value,
    disabled: f.disabled,
  };
  return multiline ? (
    <AfxTextArea {...common} rows={rows ?? 4} onChange={(e) => f.set(path, e.target.value)} />
  ) : (
    <AfxTextField {...common} onChange={(e) => f.set(path, e.target.value)} />
  );
}

function Cta({ f, path, label, optional }: { f: FormApi; path: string; label: string; optional?: boolean }) {
  const value = f.get(path);
  if (optional && (value === null || value === undefined)) {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-foreground">{label}</p>
        <Button type="button" variant="outline" size="sm" className="self-start" disabled={f.disabled} onClick={() => f.set(path, { label: '', href: '' })}>
          <Plus aria-hidden />
          {t.addCta}
        </Button>
      </div>
    );
  }
  return (
    <fieldset className="flex flex-col gap-3 rounded-md border border-border p-4">
      <legend className="px-1 text-sm font-medium text-foreground">{label}</legend>
      <div className="grid gap-4 sm:grid-cols-2">
        <Text f={f} path={`${path}.label`} label={t.ctaLabel} max={L.ctaLabel} required />
        <Text f={f} path={`${path}.href`} label={t.ctaHref} max={L.ctaHref} required hint={t.ctaHrefHint} />
      </div>
      {f.error(path) && <p className="text-xs text-destructive">{f.error(path)}</p>}
      {optional && (
        <Button type="button" variant="ghost" size="xs" className="self-start" disabled={f.disabled} onClick={() => f.set(path, null)}>
          <X aria-hidden />
          {t.removeCta}
        </Button>
      )}
    </fieldset>
  );
}

type MediaProps = { f: FormApi; path: string; label: string; types: MediaType[]; uploadKind?: UploadKind | UploadKind[]; hint?: string; required?: boolean; onCleared?: () => void };

function Media({ f, path, label, types, uploadKind, hint, required, onCleared }: MediaProps) {
  const value = str(f.get(path)) || null;
  return (
    <MediaField
      id={domId(f, path)}
      label={label}
      value={value}
      selected={value ? (f.media[value] ?? null) : null}
      onChange={(item) => {
        if (!item && onCleared) return onCleared();
        if (item) f.rememberMedia(item);
        f.set(path, item?.id ?? null);
      }}
      types={types}
      uploadKind={uploadKind}
      uploadHint={uploadKind ? t.imageHint : undefined}
      hint={hint}
      required={required}
      error={f.error(path)}
      disabled={f.disabled}
    />
  );
}

function ItemsHeader({ f, path, bounds, onAdd }: { f: FormApi; path: string; bounds: { min: number; max: number }; onAdd: () => void }) {
  const count = list(f.get(path)).length;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="text-sm font-medium text-foreground">{t.items}</p>
        <p className={f.error(path) ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'}>{f.error(path) ?? t.itemsRange(bounds.min, bounds.max)}</p>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={onAdd} disabled={f.disabled || count >= bounds.max}>
        <Plus aria-hidden />
        {t.addItem}
      </Button>
    </div>
  );
}

function removeAt(f: FormApi, path: string, index: number) {
  f.set(
    path,
    list(f.get(path)).filter((_, i) => i !== index),
  );
}

function RemoveItem({ f, path, index, min }: { f: FormApi; path: string; index: number; min: number }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      aria-label={t.removeItem(index + 1)}
      disabled={f.disabled || list(f.get(path)).length <= min}
      onClick={() => removeAt(f, path, index)}
    >
      <X aria-hidden />
    </Button>
  );
}

// ── Onglet « Contenu » ───────────────────────────────────────────────

function Intro({ f, eyebrowMax = L.eyebrow, titleRequired = true, rich = true }: { f: FormApi; eyebrowMax?: number; titleRequired?: boolean; rich?: boolean }) {
  return (
    <>
      <Text f={f} path="eyebrow" label={t.eyebrowField} max={eyebrowMax} />
      <Text f={f} path="title" label={t.titleField} max={L.title} required={titleRequired} rich={rich} />
    </>
  );
}

export function ContentFields({ kind, f }: { kind: SectionKind; f: FormApi }) {
  switch (kind) {
    case 'HERO':
      return (
        <>
          <Intro f={f} eyebrowMax={L.heroEyebrow} />
          <Text f={f} path="subtitle" label={t.subtitle} max={L.subtitle} multiline rows={3} />
          <Cta f={f} path="ctaPrimary" label={t.ctaPrimary} />
          <Cta f={f} path="ctaSecondary" label={t.ctaSecondary} optional />
          <Text f={f} path="filmLabel" label={t.filmLabel} max={L.filmLabel} hint={t.filmLabelHint} />
        </>
      );
    case 'CHAPTER':
      return (
        <>
          <Text f={f} path="label" label={t.label} max={L.label} required hint={t.labelHint} />
          <Text f={f} path="title" label={t.titleField} max={L.title} required rich />
          <Text f={f} path="paragraph" label={t.paragraph} max={L.paragraph} multiline rows={6} />
        </>
      );
    case 'PRODUCTS':
    case 'PROJECTS':
    case 'PARTNERS':
    case 'REASONS':
      return (
        <>
          <p className="rounded-md border border-border bg-surface px-4 py-3 text-sm text-muted-foreground">{t.collectionHint(collectionPageOf[kind] ?? '')}</p>
          <Intro f={f} />
          <Text f={f} path="intro" label={t.intro} max={L.intro} multiline rows={3} />
        </>
      );
    case 'CONTACT':
      return (
        <>
          <Intro f={f} />
          <Text f={f} path="intro" label={t.intro} max={L.intro} multiline rows={3} />
        </>
      );
    case 'TEXT_MEDIA':
      return (
        <>
          <Intro f={f} />
          <Text f={f} path="text" label={t.text} max={L.text} multiline rows={8} />
          <AfxField id={domId(f, 'mediaPosition')} label={t.mediaPosition}>
            <Select value={str(f.get('mediaPosition')) || 'right'} onValueChange={(v) => f.set('mediaPosition', v)} disabled={f.disabled}>
              <SelectTrigger id={domId(f, 'mediaPosition')} className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="left">{t.mediaLeft}</SelectItem>
                <SelectItem value="right">{t.mediaRight}</SelectItem>
              </SelectContent>
            </Select>
          </AfxField>
          <Cta f={f} path="cta" label={t.ctaPrimary} optional />
        </>
      );
    case 'GRID3': {
      const b = ITEM_BOUNDS.GRID3;
      return (
        <>
          <Intro f={f} />
          <ItemsHeader f={f} path="items" bounds={b} onAdd={() => f.set('items', [...list(f.get('items')), { title: '', text: '', mediaId: null }])} />
          {list(f.get('items')).map((_, i) => (
            <fieldset key={i} className="flex flex-col gap-4 rounded-md border border-border p-4">
              <div className="flex items-center justify-between">
                <legend className="text-sm font-medium text-foreground">{t.item(i + 1)}</legend>
                <RemoveItem f={f} path="items" index={i} min={b.min} />
              </div>
              <Text f={f} path={`items.${i}.title`} label={t.itemTitle} max={L.gridTitle} required />
              <Text f={f} path={`items.${i}.text`} label={t.itemText} max={L.gridText} multiline rows={3} />
            </fieldset>
          ))}
        </>
      );
    }
    case 'QUOTE':
      return (
        <>
          <Text f={f} path="quote" label={t.quote} max={L.quote} required multiline rows={4} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Text f={f} path="author" label={t.author} max={L.author} required />
            <Text f={f} path="role" label={t.role} max={L.role} />
          </div>
        </>
      );
    case 'STATS': {
      const b = ITEM_BOUNDS.STATS;
      return (
        <>
          <Intro f={f} titleRequired={false} rich={false} />
          <ItemsHeader f={f} path="items" bounds={b} onAdd={() => f.set('items', [...list(f.get('items')), { value: '', label: '' }])} />
          {list(f.get('items')).map((_, i) => (
            <div key={i} className="flex items-start gap-3 rounded-md border border-border p-4">
              <div className="grid flex-1 gap-4 sm:grid-cols-[10rem_1fr]">
                <Text f={f} path={`items.${i}.value`} label={t.statValue} max={L.statValue} required hint={t.statValueHint} />
                <Text f={f} path={`items.${i}.label`} label={t.statLabel} max={L.statLabel} required />
              </div>
              <RemoveItem f={f} path="items" index={i} min={b.min} />
            </div>
          ))}
        </>
      );
    }
    case 'VIDEO_FULL':
      return (
        <>
          <Text f={f} path="title" label={t.titleField} max={L.title} rich />
          <Text f={f} path="caption" label={t.caption} max={L.caption} />
        </>
      );
    case 'GALLERY':
      return <Intro f={f} titleRequired={false} />;
  }
}

// ── Onglet « Médias » ────────────────────────────────────────────────

const IMAGE: MediaType[] = ['IMAGE'];

export function MediaFields({ kind, f }: { kind: SectionKind; f: FormApi }) {
  if (kindsWithoutMedia.includes(kind)) return <p className="text-sm text-muted-foreground">{t.noMedia}</p>;
  switch (kind) {
    case 'HERO':
    case 'VIDEO_FULL':
      return (
        <>
          <Media f={f} path="videoMediaId" label={t.video} types={['VIDEO']} hint={t.videoHint} />
          <Media f={f} path="posterMediaId" label={t.poster} types={IMAGE} uploadKind="IMAGE" hint={t.posterHint} />
        </>
      );
    case 'CHAPTER':
      return <Media f={f} path="mediaId" label={t.chapterVisual} types={['IMAGE', 'VIDEO', 'ICON']} uploadKind={['IMAGE', 'ICON']} />;
    case 'TEXT_MEDIA':
      return <Media f={f} path="mediaId" label={t.visual} types={['IMAGE', 'VIDEO']} uploadKind="IMAGE" />;
    case 'QUOTE':
      return <Media f={f} path="mediaId" label={t.portrait} types={IMAGE} uploadKind="IMAGE" />;
    case 'GRID3':
      return (
        <>
          {list(f.get('items')).map((item, i) => (
            <Media key={i} f={f} path={`items.${i}.mediaId`} label={`${t.visual} · ${str((item as Record<string, unknown>)?.title) || t.item(i + 1)}`} types={IMAGE} uploadKind="IMAGE" />
          ))}
        </>
      );
    case 'GALLERY': {
      const ids = list(f.get('mediaIds')).map(str);
      const { max } = ITEM_BOUNDS.GALLERY;
      return (
        <div className="flex flex-col gap-5">
          <p className={f.error('mediaIds') ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'}>{f.error('mediaIds') ?? t.itemsRange(ITEM_BOUNDS.GALLERY.min, max)}</p>
          {ids.map((id, i) => (
            <Media key={`${id}-${i}`} f={f} path={`mediaIds.${i}`} label={t.galleryImage(i + 1)} types={IMAGE} uploadKind="IMAGE" onCleared={() => removeAt(f, 'mediaIds', i)} />
          ))}
          {ids.length < max && (
            <MediaField
              id={domId(f, 'mediaIds-new')}
              label={t.addImage}
              value={null}
              selected={null}
              types={IMAGE}
              uploadKind="IMAGE"
              uploadHint={t.imageHint}
              disabled={f.disabled}
              onChange={(item) => {
                if (!item) return;
                f.rememberMedia(item);
                f.set('mediaIds', [...ids, item.id]);
              }}
            />
          )}
        </div>
      );
    }
    default:
      return null;
  }
}

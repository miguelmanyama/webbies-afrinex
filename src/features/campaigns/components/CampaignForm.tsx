'use client';
import { Check, Eye, Plus, Trash2, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { AfxConfirmDialog } from '@/components/cms/AfxConfirmDialog';
import { AfxField, AfxTextField } from '@/components/cms/AfxField';
import type { MediaPickerItem } from '@/components/cms/AfxMediaPicker';
import { AfxSchedulePicker, type ScheduleState } from '@/components/cms/AfxSchedulePicker';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { apiRoutes } from '@/config/routes';
import type { PaletteKey } from '@/config/theme/default-theme';
import { cn } from '@/core/utils/cn';
import type { BadgeKind, CampaignFormat } from '@/generated/prisma/enums';
import { MediaField } from '@/features/media/components/MediaField';
import { deleteCampaign, saveCampaign } from '../actions';
import { campaignsCopy } from '../copy';
import type { BadgeProduct, CampaignFormValues, PaletteSwatch } from '../queries';
import { badgeKinds, CAMPAIGN_LIMITS, campaignFormats, type CampaignTab } from '../schema';
import { campaignHref } from '../rules';
import { CampaignStatusBadge } from './CampaignTable';

type Props = {
  initial: CampaignFormValues;
  media: MediaPickerItem | null;
  palette: PaletteSwatch[];
  products: BadgeProduct[];
  tab: CampaignTab;
};

const selectCls =
  'h-[46px] w-full rounded-md border border-border bg-surface-2 px-3 text-[15px] text-foreground outline-none hover:border-border-strong focus-visible:border-focus';

/**
 * Formulaire de campagne (US-141 → US-146) : format, champs selon le format, pastilles de la palette
 * uniquement (aucune saisie hexadécimale), badges produits, période Africa/Douala avec contrôle R6.
 */
export function CampaignForm({ initial, media, palette, products, tab }: Props) {
  const id = useId();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [v, setV] = useState(initial);
  const [selectedMedia, setSelectedMedia] = useState(media);
  const [schedule, setSchedule] = useState<ScheduleState>(() => ({
    start: initial.startsAt ? new Date(initial.startsAt) : null,
    end: initial.endsAt ? new Date(initial.endsAt) : null,
    valid: Boolean(initial.startsAt && initial.endsAt),
    error: null,
  }));
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [badgeProduct, setBadgeProduct] = useState('');
  const [badgeKind, setBadgeKind] = useState<BadgeKind>('PROMO');

  const set = <K extends keyof CampaignFormValues>(key: K, value: CampaignFormValues[K]) => setV((prev) => ({ ...prev, [key]: value }));
  const err = (key: string) => errors[key]?.[0];
  const close = () => router.replace(campaignHref(tab), { scroll: false });

  const swatch = palette.find((s) => s.key === v.accentToken);
  const accentAllowed = swatch?.contrastOk ?? false;
  const productName = (pid: string) => products.find((p) => p.id === pid)?.name ?? pid;
  const available = products.filter((p) => !v.badges.some((b) => b.productId === p.id));
  const isNew = !v.id;

  function submit(enabled: boolean) {
    if (!schedule.valid || !schedule.start || !schedule.end) return;
    startTransition(async () => {
      const result = await saveCampaign({
        ...v,
        id: v.id ?? undefined,
        startsAt: schedule.start,
        endsAt: schedule.end,
        enabled,
        themeAccent: v.themeAccent && accentAllowed,
      });
      if (!result.ok) {
        setErrors(result.error.fieldErrors ?? {});
        toast.error(result.error.message);
        return;
      }
      setErrors({});
      toast.success(enabled ? campaignsCopy.scheduled : campaignsCopy.saved);
      if (isNew) router.replace(campaignHref(tab, result.data.id), { scroll: false });
    });
  }

  async function remove() {
    if (!v.id) return;
    const result = await deleteCampaign({ id: v.id });
    if (!result.ok) {
      toast.error(result.error.message);
      return false;
    }
    toast.success(campaignsCopy.deleted);
    close();
  }

  function addBadge() {
    if (!badgeProduct) return;
    set('badges', [...v.badges, { productId: badgeProduct, kind: badgeKind }]);
    setBadgeProduct('');
  }

  return (
    <Sheet open onOpenChange={(open) => !open && close()}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 overflow-y-auto bg-surface p-0 sm:max-w-xl">
        <SheetHeader className="border-b border-border p-5">
          <div className="flex items-center gap-3 pr-8">
            <SheetTitle className="truncate">{isNew ? campaignsCopy.newTitle : v.name}</SheetTitle>
            {initial.status && <CampaignStatusBadge status={initial.status} />}
          </div>
          <SheetDescription>{campaignsCopy.formIntro}</SheetDescription>
        </SheetHeader>

        <form
          className="flex flex-1 flex-col gap-6 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            submit(true);
          }}
        >
          <AfxTextField
            id={`${id}-name`}
            label={campaignsCopy.name}
            required
            value={v.name}
            maxLength={CAMPAIGN_LIMITS.name}
            onChange={(e) => set('name', e.target.value)}
            error={err('name')}
          />

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium text-foreground">{campaignsCopy.format}</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {campaignFormats.map((f: CampaignFormat) => (
                <label
                  key={f}
                  className={cn(
                    'flex cursor-pointer flex-col gap-1 rounded-md border p-3 text-sm transition-colors',
                    v.format === f ? 'border-primary bg-primary/10' : 'border-border hover:border-border-strong',
                  )}
                >
                  <span className="flex items-center gap-2 font-medium text-foreground">
                    <input type="radio" name={`${id}-format`} value={f} checked={v.format === f} onChange={() => set('format', f)} className="accent-primary" />
                    {campaignsCopy.formats[f]}
                  </span>
                  <span className="text-xs text-muted-foreground">{campaignsCopy.formatHints[f]}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {v.format !== 'NONE' && (
            <>
              <AfxTextField
                id={`${id}-text`}
                label={campaignsCopy.text}
                required={v.format === 'BANNER'}
                value={v.text}
                maxLength={CAMPAIGN_LIMITS.text}
                count={{ value: v.text.length, max: CAMPAIGN_LIMITS.text }}
                onChange={(e) => set('text', e.target.value)}
                error={err('text')}
              />
              <AfxTextField
                id={`${id}-link`}
                label={campaignsCopy.link}
                value={v.link}
                placeholder="#contact"
                hint={campaignsCopy.linkHint}
                onChange={(e) => set('link', e.target.value)}
                error={err('link')}
              />
              <MediaField
                id={`${id}-media`}
                label={campaignsCopy.visual}
                value={v.mediaId}
                selected={selectedMedia}
                onChange={(item) => {
                  setSelectedMedia(item);
                  set('mediaId', item?.id ?? null);
                }}
                types={['IMAGE']}
                uploadKind="IMAGE"
                required={v.format === 'FLOATING'}
                hint={campaignsCopy.visualHint}
                error={err('mediaId')}
              />
            </>
          )}

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium text-foreground">{campaignsCopy.accent}</legend>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={campaignsCopy.accent}>
              {palette.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  role="radio"
                  aria-checked={v.accentToken === s.key}
                  title={s.label}
                  onClick={() => set('accentToken', s.key as PaletteKey)}
                  className={cn(
                    'flex items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-xs',
                    v.accentToken === s.key ? 'border-primary text-foreground' : 'border-border text-muted-foreground hover:border-border-strong',
                  )}
                >
                  <span className="flex size-6 items-center justify-center rounded-full border border-border" style={{ backgroundColor: s.value }}>
                    {v.accentToken === s.key && <Check className="size-3.5 text-foreground mix-blend-difference" aria-hidden />}
                  </span>
                  {s.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{campaignsCopy.accentHint}</p>
            {err('accentToken') && <p className="text-xs text-destructive">{err('accentToken')}</p>}
          </fieldset>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor={`${id}-themeAccent`}>{campaignsCopy.themeAccent}</Label>
              <Switch
                id={`${id}-themeAccent`}
                checked={v.themeAccent && accentAllowed}
                disabled={!accentAllowed}
                onCheckedChange={(c) => set('themeAccent', c)}
                aria-describedby={`${id}-themeAccent-hint`}
              />
            </div>
            <p id={`${id}-themeAccent-hint`} className={cn('text-xs', accentAllowed ? 'text-muted-foreground' : 'text-warning')}>
              {accentAllowed ? campaignsCopy.themeAccentHint : campaignsCopy.themeAccentRefused(swatch?.ratioLabel ?? '—')}
            </p>
            {err('themeAccent') && <p className="text-xs text-destructive">{err('themeAccent')}</p>}
          </div>

          <AfxField id={`${id}-badge-product`} label={campaignsCopy.badges} hint={campaignsCopy.badgesHint} error={err('badges')}>
            <ul className="flex flex-col gap-1.5">
              {v.badges.length === 0 && <li className="text-sm text-muted-foreground">{campaignsCopy.noBadge}</li>}
              {v.badges.map((b) => (
                <li key={b.productId} className="flex items-center justify-between gap-2 rounded-md border border-border bg-surface-2 px-3 py-1.5 text-sm">
                  <span>
                    {productName(b.productId)} · <span className="font-mono text-xs uppercase">{campaignsCopy.badgeKinds[b.kind]}</span>
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={campaignsCopy.removeBadge(productName(b.productId))}
                    onClick={() => set('badges', v.badges.filter((x) => x.productId !== b.productId))}
                  >
                    <X aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-end gap-2">
              <select
                id={`${id}-badge-product`}
                aria-label={campaignsCopy.badgeProduct}
                className={cn(selectCls, 'min-w-0 flex-1')}
                value={badgeProduct}
                onChange={(e) => setBadgeProduct(e.target.value)}
                disabled={!available.length}
              >
                <option value="">{available.length ? campaignsCopy.badgeProduct : campaignsCopy.noProduct}</option>
                {available.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <select aria-label={campaignsCopy.badgeKind} className={cn(selectCls, 'w-32')} value={badgeKind} onChange={(e) => setBadgeKind(e.target.value as BadgeKind)}>
                {badgeKinds.map((k) => (
                  <option key={k} value={k}>
                    {campaignsCopy.badgeKinds[k]}
                  </option>
                ))}
              </select>
              <Button type="button" variant="outline" size="sm" onClick={addBadge} disabled={!badgeProduct}>
                <Plus aria-hidden />
                {campaignsCopy.addBadge}
              </Button>
            </div>
          </AfxField>

          <AfxSchedulePicker
            value={{ start: schedule.start, end: schedule.end }}
            onChange={setSchedule}
            startLabel={campaignsCopy.start}
            endLabel={campaignsCopy.end}
            requireStart
            requireEnd
          />
          {err('endsAt') && !schedule.error && <p className="-mt-4 text-xs text-destructive">{err('endsAt')}</p>}

          <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border pt-4">
            {v.id && (
              <AfxConfirmDialog
                title={campaignsCopy.deleteTitle(v.name)}
                description={campaignsCopy.deleteBody}
                confirmLabel={campaignsCopy.delete}
                tone="destructive"
                onConfirm={remove}
                trigger={
                  <Button type="button" variant="ghost" size="sm" disabled={pending}>
                    <Trash2 aria-hidden />
                    {campaignsCopy.delete}
                  </Button>
                }
              />
            )}
            <div className="ml-auto flex flex-wrap gap-2">
              <Button asChild variant="secondary" size="sm">
                <a href={apiRoutes.previewEnable} target="_blank" rel="noopener">
                  <Eye aria-hidden />
                  {campaignsCopy.preview}
                </a>
              </Button>
              {!initial.enabled && (
                <Button type="button" variant="outline" size="sm" disabled={pending || !schedule.valid} onClick={() => submit(false)}>
                  {campaignsCopy.saveDraft}
                </Button>
              )}
              <Button type="submit" size="sm" disabled={pending || !schedule.valid}>
                {initial.enabled ? campaignsCopy.save : campaignsCopy.schedule}
              </Button>
            </div>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}

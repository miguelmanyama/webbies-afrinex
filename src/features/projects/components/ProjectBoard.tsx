'use client';
import { AlertTriangle, CheckCircle2, FolderKanban, Plus, RefreshCw } from 'lucide-react';
import Image from 'next/image';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { AfxEmptyState } from '@/components/cms/AfxEmptyState';
import { AfxTextArea, AfxTextField } from '@/components/cms/AfxField';
import type { MediaPickerItem } from '@/components/cms/AfxMediaPicker';
import { AfxSortableList } from '@/components/cms/AfxSortableList';
import { AfxStatusBadge } from '@/components/cms/AfxStatusBadge';
import { Button } from '@/components/ui/button';
import { reorderCollection } from '@/features/collections/actions';
import { ItemSheet, useItemSave } from '@/features/collections/components/ItemSheet';
import { ItemStatus } from '@/features/collections/components/ItemStatus';
import { OrderBar } from '@/features/collections/components/OrderBar';
import { NEW_ITEM, useSelection } from '@/features/collections/components/use-selection';
import { issuesToErrors } from '@/features/collections/form-errors';
import { MediaField } from '@/features/media/components/MediaField';
import { recheckProject, saveProject, type FrameStatus } from '../actions';
import { projectsCopy } from '../copy';
import type { ProjectRow, ProjectValues } from '../queries';
import { PROJECT_LIMITS, projectFormSchema } from '../schema';

const emptyValues: ProjectValues = { title: '', client: '', description: '', url: '', year: String(new Date().getFullYear()), category: '', fallbackMediaId: '' };

/** Résultat du test d'intégration (US-111 CA2) : badge + alerte, et « Revérifier » (CA4). */
function FrameNotice({ frame, onRecheck, busy }: { frame: FrameStatus; onRecheck?: () => void; busy: boolean }) {
  const live = frame.mode === 'LIVE';
  return (
    <div role="status" className={`flex gap-3 rounded-md border px-3 py-2.5 text-sm ${live ? 'border-success/30 bg-success/5' : 'border-warning/30 bg-warning/5'}`}>
      {live ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /> : <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />}
      <div className="flex-1">
        <AfxStatusBadge status={frame.mode} />
        <p className="mt-1 text-muted-foreground">{live ? projectsCopy.liveOk : `${frame.message ?? projectsCopy.frameRefused}. ${projectsCopy.fallbackUsed}`}</p>
      </div>
      {onRecheck && (
        <Button type="button" variant="ghost" size="xs" onClick={onRecheck} disabled={busy}>
          <RefreshCw className={busy ? 'animate-spin' : undefined} aria-hidden />
          {busy ? projectsCopy.rechecking : projectsCopy.recheck}
        </Button>
      )}
    </div>
  );
}

function ProjectEditor({ row, onClose }: { row: ProjectRow | null; onClose: () => void }) {
  const formId = 'project-form';
  const [values, setValues] = useState<ProjectValues>(row?.values ?? emptyValues);
  const [fallback, setFallback] = useState<MediaPickerItem | null>(row?.fallback ?? null);
  const [frame, setFrame] = useState<FrameStatus | null>(row ? { mode: row.previewMode, message: null } : null);
  const [checking, startCheck] = useTransition();
  const { pending, errors, setErrors, submit } = useItemSave('Project', () => onClose());
  const set = <K extends keyof ProjectValues>(key: K, value: ProjectValues[K]) => setValues((v) => ({ ...v, [key]: value }));

  function run(publish: boolean) {
    const parsed = projectFormSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(issuesToErrors(parsed.error.issues));
      toast.error('Certains champs sont invalides');
      return;
    }
    submit(async () => {
      const result = await saveProject({ ...parsed.data, id: row?.id, fallbackMediaId: values.fallbackMediaId || null });
      // US-111 CA2 : alerte quand le site refuse l'aperçu en direct.
      if (result.ok && result.data.frame.message) toast.warning(`${result.data.frame.message}. ${projectsCopy.fallbackUsed}`);
      return result;
    }, { publish });
  }

  function recheck() {
    if (!row) return;
    startCheck(async () => {
      const result = await recheckProject({ id: row.id });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setFrame(result.data);
      toast.success(result.data.mode === 'LIVE' ? projectsCopy.checkedLive : projectsCopy.checkedFallback);
    });
  }

  return (
    <ItemSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={row ? projectsCopy.editTitle(row.values.title) : projectsCopy.newTitle}
      type="Project"
      state={row}
      label={row?.values.title ?? ''}
      formId={formId}
      pending={pending}
      onPublish={() => run(true)}
      // US-110 CA4, US-112 CA2, R15 : pas de publication sans aperçu de secours.
      publishBlockedReason={values.fallbackMediaId ? null : projectsCopy.publishNeedsFallback}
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
          id={`${formId}-title`}
          label={projectsCopy.titleField}
          required
          value={values.title}
          count={{ value: values.title.length, max: PROJECT_LIMITS.title }}
          error={errors.title}
          onChange={(e) => set('title', e.target.value)}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <AfxTextField id={`${formId}-client`} label={projectsCopy.client} value={values.client} error={errors.client} onChange={(e) => set('client', e.target.value)} />
          <AfxTextField id={`${formId}-category`} label={projectsCopy.category} value={values.category} error={errors.category} onChange={(e) => set('category', e.target.value)} />
        </div>
        <AfxTextArea
          id={`${formId}-description`}
          label={projectsCopy.descriptionField}
          rows={3}
          value={values.description}
          count={{ value: values.description.length, max: PROJECT_LIMITS.description }}
          error={errors.description}
          onChange={(e) => set('description', e.target.value)}
        />
        <div className="grid gap-5 sm:grid-cols-[1fr_7rem]">
          <AfxTextField
            id={`${formId}-url`}
            label={projectsCopy.url}
            required
            type="url"
            inputMode="url"
            placeholder="https://"
            value={values.url}
            hint={projectsCopy.urlHint}
            error={errors.url}
            onChange={(e) => set('url', e.target.value)}
          />
          <AfxTextField id={`${formId}-year`} label={projectsCopy.year} required inputMode="numeric" value={values.year} error={errors.year} onChange={(e) => set('year', e.target.value)} />
        </div>
        {frame && <FrameNotice frame={frame} onRecheck={row ? recheck : undefined} busy={checking} />}
        <MediaField
          id={`${formId}-fallback`}
          label={projectsCopy.fallback}
          value={values.fallbackMediaId || null}
          selected={fallback}
          onChange={(item) => {
            setFallback(item);
            set('fallbackMediaId', item?.id ?? '');
          }}
          types={['IMAGE', 'VIDEO']}
          uploadKind={['PROJECT_FALLBACK_IMAGE', 'PROJECT_FALLBACK_VIDEO']}
          uploadHint={projectsCopy.fallbackHint}
          hint={projectsCopy.fallbackHint}
          required
          error={errors.fallbackMediaId}
        />
      </form>
    </ItemSheet>
  );
}

/** Projets (US-110 → US-115) — wireframe 03, écran 6. */
export function ProjectBoard({ rows, orderPending, initialSelected }: { rows: ProjectRow[]; orderPending: boolean; initialSelected: string | null }) {
  const { selected, select, isNew } = useSelection('projet', initialSelected);
  const current = rows.find((r) => r.id === selected) ?? null;

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => select(NEW_ITEM)}>
          <Plus aria-hidden />
          {projectsCopy.add}
        </Button>
      </div>
      <OrderBar type="Project" pending={orderPending} />
      {rows.length === 0 ? (
        <AfxEmptyState icon={FolderKanban} title={projectsCopy.emptyTitle} description={projectsCopy.emptyIntro} />
      ) : (
        <AfxSortableList
          aria-label={projectsCopy.listLabel}
          items={rows}
          getLabel={(r) => r.values.title}
          onReorder={async (ids) => {
            const result = await reorderCollection({ type: 'Project', ids });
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
              <span className="w-6 font-mono text-xs text-subtle-foreground tabular-nums">{String(i + 1).padStart(2, '0')}</span>
              {/* US-112 CA4 : vignette de l'aperçu de secours. */}
              <span className="relative aspect-video w-16 shrink-0 overflow-hidden rounded bg-surface-2">
                {r.fallback?.thumbUrl && <Image src={r.fallback.thumbUrl} alt="" fill sizes="64px" className="object-cover" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-foreground">{r.values.title}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {r.published ? r.values.url.replace(/^https:\/\//, '').replace(/\/$/, '') : projectsCopy.notPublished}
                </span>
              </span>
              {!r.values.fallbackMediaId && <span className="hidden text-xs text-warning sm:inline">{projectsCopy.fallbackRequired}</span>}
              <AfxStatusBadge status={r.previewMode} className="hidden sm:inline-flex" />
              <ItemStatus state={r} className="justify-end" />
            </button>
          )}
        />
      )}
      {(isNew || current) && <ProjectEditor key={selected ?? ''} row={isNew ? null : current} onClose={() => select(null)} />}
    </>
  );
}

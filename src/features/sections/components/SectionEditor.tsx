'use client';
import { EyeOff, RotateCcw } from 'lucide-react';
import { useEffect, useEffectEvent, useId, useRef, useState } from 'react';
import { toast } from 'sonner';
import { AfxConfirmDialog } from '@/components/cms/AfxConfirmDialog';
import type { MediaPickerItem } from '@/components/cms/AfxMediaPicker';
import { AfxPublishBar } from '@/components/cms/AfxPublishBar';
import type { AfxStatus } from '@/components/cms/AfxStatusBadge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { apiRoutes } from '@/config/routes';
import { discardChange, publishOne } from '@/features/preview/actions';
import { previewCopy } from '@/features/preview/copy';
import { saveSectionDraft } from '../actions';
import { sectionsCopy as t } from '../copy';
import type { SectionDetail } from '../queries';
import { ContentFields, MediaFields, type FormApi } from './SectionFields';
import { SectionSchedule } from './SectionSchedule';

/** US-083 CA1 : autosauvegarde du brouillon toutes les 20 s. */
const AUTOSAVE_MS = 20_000;

type Data = Record<string, unknown>;

function getIn(obj: unknown, path: string[]): unknown {
  return path.reduce<unknown>((acc, key) => (acc && typeof acc === 'object' ? (acc as Record<string, unknown>)[key] : undefined), obj);
}

/** Écriture immuable par chemin (« items.0.title ») ; les index numériques désignent des tableaux. */
function setIn(obj: unknown, path: string[], value: unknown): unknown {
  if (!path.length) return value;
  const [head, ...rest] = path;
  if (Array.isArray(obj) || /^\d+$/.test(head)) {
    const arr = Array.isArray(obj) ? [...obj] : [];
    arr[Number(head)] = setIn(arr[Number(head)], rest, value);
    return arr;
  }
  const base = obj && typeof obj === 'object' ? (obj as Record<string, unknown>) : {};
  return { ...base, [head]: setIn(base[head], rest, value) };
}

/**
 * Éditeur d'une section (US-081 → US-084, US-132, US-134) : onglets Contenu / Médias / Planification,
 * brouillon enregistré toutes les 20 s et à la demande, publication et abandon du brouillon.
 * Le statut, le brouillon et la planification viennent du serveur (rafraîchis après chaque action).
 */
export function SectionEditor({ section }: { section: SectionDetail }) {
  const idBase = useId();
  const [data, setData] = useState<Data>(section.editData);
  const [media, setMedia] = useState(section.media);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(section.savedAt ? new Date(section.savedAt) : null);
  // Compteur de saisies : une frappe pendant l'enregistrement laisse le formulaire « modifié ».
  const edits = useRef(0);
  const failedAt = useRef(-1);

  const form: FormApi = {
    idBase,
    get: (path) => getIn(data, path.split('.')),
    set: (path, value) => {
      edits.current += 1;
      setData((d) => setIn(d, path.split('.'), value) as Data);
      setDirty(true);
      setErrors((e) => {
        if (!Object.keys(e).some((k) => k === path || k.startsWith(`${path}.`))) return e;
        return Object.fromEntries(Object.entries(e).filter(([k]) => k !== path && !k.startsWith(`${path}.`)));
      });
    },
    error: (path) => errors[path]?.[0],
    media,
    rememberMedia: (item: MediaPickerItem) => setMedia((m) => ({ ...m, [item.id]: item })),
    disabled: publishing,
  };

  async function save(opts: { silent?: boolean } = {}): Promise<boolean> {
    if (saving) return false;
    const at = edits.current;
    setSaving(true);
    const result = await saveSectionDraft({ id: section.id, data });
    setSaving(false);
    if (result.ok) {
      setSavedAt(new Date(result.data.savedAt));
      setErrors({});
      failedAt.current = -1;
      if (edits.current === at) setDirty(false);
      if (!opts.silent) toast.success(t.saved);
      return true;
    }
    failedAt.current = at;
    setErrors(result.error.fieldErrors ?? {});
    if (!opts.silent || !result.error.fieldErrors) toast.error(result.error.fieldErrors ? t.invalidForm : result.error.message || t.saveFailed);
    return false;
  }

  const onTick = useEffectEvent(() => {
    // Pas de nouvel essai tant qu'un contenu refusé n'a pas été modifié.
    if (dirty && !saving && !publishing && failedAt.current !== edits.current) void save({ silent: true });
  });
  useEffect(() => {
    const timer = setInterval(onTick, AUTOSAVE_MS);
    return () => clearInterval(timer);
  }, []);

  const onBeforeUnload = useEffectEvent((e: BeforeUnloadEvent) => {
    if (dirty) e.preventDefault();
  });
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => onBeforeUnload(e);
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, []);

  async function publish() {
    setPublishing(true);
    try {
      if (dirty && !(await save({ silent: true }))) return;
      const result = await publishOne({ type: 'Section', id: section.id });
      if (!result.ok) {
        toast.error(result.error.message); // US-132 CA4 : raison affichée
        return;
      }
      toast.success(previewCopy.published(result.data.versionId, result.data.count));
      if (result.data.warning) toast.warning(result.data.warning); // US-132 CA5
    } finally {
      setPublishing(false);
    }
  }

  function preview() {
    // Ouverture synchrone (bloqueurs de fenêtres), puis enregistrement du brouillon avant d'afficher l'aperçu.
    const win = window.open('about:blank', '_blank');
    void (async () => {
      if (dirty) await save({ silent: true });
      if (win) win.location.href = apiRoutes.previewEnable;
      else window.location.href = apiRoutes.previewEnable;
    })();
  }

  async function discard(): Promise<boolean> {
    if (section.hasDraft) {
      const result = await discardChange({ type: 'Section', id: section.id });
      if (!result.ok) {
        toast.error(result.error.message);
        return false;
      }
    }
    edits.current += 1;
    setData(section.publishedData);
    setDirty(false);
    setErrors({});
    setSavedAt(null);
    toast.success(t.discarded);
    return true;
  }

  const status: AfxStatus = section.status === 'SCHEDULED' ? 'SCHEDULED' : dirty || section.hasDraft ? 'DRAFT' : section.status;
  const nothingToPublish = !dirty && !section.hasDraft && section.published;
  const formError = errors._form?.[0];

  return (
    <div className="flex min-h-full flex-col">
      <header className="mb-6">
        <p className="eyebrow mb-2">
          {section.kindLabel} {section.number}
        </p>
        <h2 className="display text-3xl text-foreground">{section.label}</h2>
        {!section.visible && (
          <p className="mt-3 inline-flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-2 text-xs text-muted-foreground">
            <EyeOff className="size-3.5" aria-hidden />
            {t.hiddenNotice}
          </p>
        )}
      </header>

      <Tabs defaultValue="content" className="flex-1">
        <TabsList>
          <TabsTrigger value="content">{t.tabContent}</TabsTrigger>
          <TabsTrigger value="media">{t.tabMedia}</TabsTrigger>
          <TabsTrigger value="schedule">{t.tabSchedule}</TabsTrigger>
        </TabsList>
        <TabsContent value="content" className="mt-4 flex max-w-3xl flex-col gap-5 pb-8">
          {formError && <p className="text-sm text-destructive">{formError}</p>}
          <ContentFields kind={section.kind} f={form} />
        </TabsContent>
        <TabsContent value="media" className="mt-4 flex max-w-3xl flex-col gap-6 pb-8">
          <MediaFields kind={section.kind} f={form} />
        </TabsContent>
        <TabsContent value="schedule" className="mt-4 max-w-3xl pb-8">
          <SectionSchedule key={`${section.publishAt}|${section.unpublishAt}`} id={section.id} publishAt={section.publishAt} unpublishAt={section.unpublishAt} disabled={publishing} />
        </TabsContent>
      </Tabs>

      <AfxPublishBar
        className="-mx-4 sm:-mx-6"
        status={status}
        savedAt={savedAt}
        saving={saving}
        dirty={dirty}
        onSave={() => void save()}
        onPreview={preview}
        onPublish={() => void publish()}
        publishing={publishing || nothingToPublish}
        extra={
          (section.hasDraft || dirty) && (
            <AfxConfirmDialog
              title={t.discardTitle}
              description={t.discardBody}
              confirmLabel={t.discard}
              tone="destructive"
              onConfirm={discard}
              trigger={
                <Button type="button" variant="ghost" size="sm" disabled={saving || publishing}>
                  <RotateCcw aria-hidden />
                  {t.discard}
                </Button>
              }
            />
          )
        }
      />
    </div>
  );
}

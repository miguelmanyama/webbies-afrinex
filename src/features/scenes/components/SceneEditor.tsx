'use client';
import { Box, Trash2 } from 'lucide-react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { AfxConfirmDialog } from '@/components/cms/AfxConfirmDialog';
import type { MediaPickerItem } from '@/components/cms/AfxMediaPicker';
import { AfxPublishBar } from '@/components/cms/AfxPublishBar';
import { AfxStatusBadge } from '@/components/cms/AfxStatusBadge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { apiRoutes } from '@/config/routes';
import { cn } from '@/core/utils/cn';
import { MediaField } from '@/features/media/components/MediaField';
import { discardChange, publishOne } from '@/features/preview/actions';
import { reportPublish } from '@/features/preview/feedback';
import { defaultCamera } from '@/features/site/three/types';
import { getModelInfo, saveSceneDraft } from '../actions';
import { scenesCopy as t } from '../copy';
import type { ModelInfo, SceneChapter, ScenesEditorData } from '../queries';
import { MAX_CAMERAS, moveCamera, publishBlocker } from '../rules';
import type { SceneDraftInput } from '../schema';
import { CameraKeyframes } from './CameraKeyframes';
import { InteractionSwitches, LightingPicker, PerfEstimate } from './ScenePanels';
import type { ViewportHandle } from './SceneViewport';

// three.js n'est chargé que sur cette page, côté client.
const SceneViewport = dynamic(() => import('./SceneViewport').then((m) => m.SceneViewport), { ssr: false });

type Props = { data: ScenesEditorData; initial: { sceneId?: string | null; sectionId?: string | null } };

/**
 * Éditeur de scènes 3D (page CMS #14) : chapitres à gauche, vue au centre, réglages à droite.
 * « Enregistrer » écrit le brouillon ; « Publier » passe par le flux commun, bloqué sans rendu de secours (R12).
 */
export function SceneEditor({ data, initial }: Props) {
  const first =
    data.chapters.find((c) => c.scene?.id === initial.sceneId) ?? data.chapters.find((c) => c.sectionId === initial.sectionId) ?? data.chapters[0] ?? null;
  const [sectionId, setSectionId] = useState(first?.sectionId ?? null);
  const chapter = data.chapters.find((c) => c.sectionId === sectionId) ?? null;

  if (!chapter) return <p className="text-sm text-muted-foreground">{t.noChapter}</p>;

  return (
    <div className="grid gap-6 xl:grid-cols-[220px_1fr]">
      <nav aria-label={t.chapters} className="flex flex-col gap-2">
        <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{t.chapters}</h2>
        <ul className="flex flex-col gap-1">
          {data.chapters.map((c) => (
            <li key={c.sectionId}>
              <button
                type="button"
                aria-current={c.sectionId === chapter.sectionId ? 'page' : undefined}
                onClick={() => setSectionId(c.sectionId)}
                className={cn(
                  'flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  c.sectionId === chapter.sectionId ? 'bg-primary/10 font-medium text-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                <span className="font-mono text-xs tabular-nums">{c.number}</span>
                <span className="min-w-0 flex-1 truncate">{c.label}</span>
                {c.scene ? <Box className="size-3.5" aria-hidden /> : <span className="text-[11px]">{t.noScene}</span>}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      {/* Clé : changer de chapitre repart de ses valeurs enregistrées. */}
      <ChapterScene key={`${chapter.sectionId}:${chapter.scene?.id ?? 'new'}:${chapter.scene?.pending ?? false}`} chapter={chapter} media={data.media} models={data.models} />
    </div>
  );
}

function ChapterScene({ chapter, media, models }: { chapter: SceneChapter; media: Record<string, MediaPickerItem>; models: Record<string, ModelInfo> }) {
  const [values, setValues] = useState<SceneDraftInput>(chapter.values);
  const [picked, setPicked] = useState<Record<string, MediaPickerItem>>({});
  const [modelInfo, setModelInfo] = useState<ModelInfo | null>(chapter.values.modelMediaId ? (models[chapter.values.modelMediaId] ?? null) : null);
  const [dirty, setDirty] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [playing, setPlaying] = useState(false);
  const [showFallback, setShowFallback] = useState(false);
  const [modelFailed, setModelFailed] = useState(false);
  const [saving, startSave] = useTransition();
  const [publishing, startPublish] = useTransition();
  const viewport = useRef<ViewportHandle>(null);

  const item = (id: string | null) => (id ? (picked[id] ?? media[id] ?? null) : null);
  const patch = (p: Partial<SceneDraftInput>) => {
    setValues((v) => ({ ...v, ...p }));
    setDirty(true);
  };

  const pickModel = async (m: MediaPickerItem | null) => {
    if (m) setPicked((p) => ({ ...p, [m.id]: m }));
    patch({ modelMediaId: m?.id ?? null });
    setModelFailed(false);
    if (!m) return setModelInfo(null);
    const r = await getModelInfo(m.id);
    if (r.ok) setModelInfo(r.data);
    else toast.error(r.error.message);
  };

  const save = () =>
    startSave(async () => {
      const r = await saveSceneDraft(values);
      if (!r.ok) return void toast.error(r.error.message);
      setDirty(false);
      setSavedAt(new Date());
      toast.success(t.saved);
    });

  const blocker = publishBlocker(values);
  const sceneId = chapter.scene?.id ?? null;
  const fallback = item(values.fallbackMediaId);
  const firstView = values.cameras[0] ?? defaultCamera;

  return (
    <div className="flex min-w-0 flex-col">
      <div className="grid gap-6 lg:grid-cols-[1fr_minmax(300px,360px)]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-medium text-foreground">{chapter.label}</h2>
            {chapter.scene && <AfxStatusBadge status={chapter.scene.pending ? 'DRAFT' : 'PUBLISHED'} />}
            <div className="ml-auto flex items-center gap-2">
              <Switch id="scene-fallback-preview" checked={showFallback} onCheckedChange={setShowFallback} disabled={!fallback} />
              <Label htmlFor="scene-fallback-preview" className="text-sm">
                {t.fallbackPreview}
              </Label>
            </div>
          </div>
          <div className="relative aspect-video overflow-hidden rounded-lg border border-border bg-surface-2">
            {modelInfo && !modelFailed ? (
              <SceneViewport
                modelUrl={modelInfo.url}
                lighting={values.lighting}
                initial={firstView}
                handle={viewport}
                onError={() => setModelFailed(true)}
              />
            ) : (
              <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-muted-foreground">{t.noModel}</p>
            )}
            {/* US-214 CA3 : rendu de secours prévisualisable, tel que le site l'affiche. */}
            {showFallback && fallback?.thumbUrl && (
              <Image src={fallback.thumbUrl} alt={fallback.alt || fallback.name} fill sizes="(min-width: 1280px) 60vw, 100vw" className="object-cover" />
            )}
          </div>
          <p className="text-xs text-muted-foreground">{t.viewportHint}</p>
          <CameraKeyframes
            cameras={values.cameras}
            playing={playing}
            disabled={!modelInfo || modelFailed}
            onSaveView={() => {
              const v = viewport.current?.capture();
              if (v && values.cameras.length < MAX_CAMERAS) patch({ cameras: [...values.cameras, v] });
            }}
            onReplace={(i) => {
              const v = viewport.current?.capture();
              if (v) patch({ cameras: values.cameras.map((c, j) => (j === i ? v : c)) });
            }}
            onGoTo={(i) => values.cameras[i] && viewport.current?.goTo(values.cameras[i])}
            onMove={(i, d) => patch({ cameras: moveCamera(values.cameras, i, d) })}
            onRemove={(i) => patch({ cameras: values.cameras.filter((_, j) => j !== i) })}
            onPlay={() => {
              setPlaying(true);
              viewport.current?.play(values.cameras, () => setPlaying(false));
            }}
            onStop={() => viewport.current?.stop()}
          />
        </div>

        <div className="flex flex-col gap-6">
          <MediaField
            id="scene-model"
            label={t.model}
            hint={t.modelHint}
            value={values.modelMediaId}
            selected={item(values.modelMediaId)}
            onChange={(m) => void pickModel(m)}
            types={['MODEL3D']}
            uploadKind="MODEL3D"
          />
          <PerfEstimate model={modelInfo} />
          <MediaField
            id="scene-fallback"
            label={t.fallback}
            hint={t.fallbackHint}
            required
            error={values.fallbackMediaId ? undefined : t.fallbackMissing}
            value={values.fallbackMediaId}
            selected={fallback}
            onChange={(m) => {
              if (m) setPicked((p) => ({ ...p, [m.id]: m }));
              patch({ fallbackMediaId: m?.id ?? null });
            }}
            types={['IMAGE', 'VIDEO']}
            uploadKind="IMAGE"
          />
          <LightingPicker value={values.lighting} onChange={(lighting) => patch({ lighting })} />
          <InteractionSwitches value={values} onChange={patch} />
        </div>
      </div>

      <AfxPublishBar
        className="mt-6"
        status={chapter.scene ? (chapter.scene.pending ? 'DRAFT' : 'PUBLISHED') : 'DRAFT'}
        savedAt={savedAt}
        saving={saving}
        dirty={dirty}
        onSave={save}
        previewHref={apiRoutes.previewEnable}
        onPublish={() => sceneId && startPublish(async () => void reportPublish(await publishOne({ type: 'Scene', id: sceneId })))}
        publishing={publishing}
        publishDisabledReason={blocker ?? (dirty || !sceneId ? t.saveFirst : null)}
        extra={
          sceneId &&
          chapter.scene?.pending && (
            <AfxConfirmDialog
              title={t.discard}
              description={t.discardConfirm}
              tone="destructive"
              confirmLabel={t.discard}
              onConfirm={async () => {
                const r = await discardChange({ type: 'Scene', id: sceneId });
                if (r.ok) toast.success(t.discarded);
                else toast.error(r.error.message);
                return r.ok;
              }}
              trigger={
                <Button type="button" variant="ghost" size="sm">
                  <Trash2 aria-hidden />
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

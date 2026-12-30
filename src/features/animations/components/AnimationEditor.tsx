'use client';
import { Trash2 } from 'lucide-react';
import { useEffect, useMemo, useTransition } from 'react';
import { toast } from 'sonner';
import { AfxConfirmDialog } from '@/components/cms/AfxConfirmDialog';
import { AfxPublishBar } from '@/components/cms/AfxPublishBar';
import { Button } from '@/components/ui/button';
import { apiRoutes } from '@/config/routes';
import type { MotionParams, PresetKey } from '@/config/motion/presets';
import { presets } from '@/config/motion/presets';
import { discardChange, publishOne } from '@/features/preview/actions';
import { reportPublish } from '@/features/preview/feedback';
import { saveAnimation, toggleAnimation } from '../actions';
import { animationsCopy as t } from '../copy';
import type { EditorSection } from '../queries';
import { blockId, presetsFor, previewMotion, type BlockState } from '../rules';
import { useAnimationsStore } from '../store';
import { BlockTree } from './BlockTree';
import { ParamsPanel } from './ParamsPanel';
import { PresetGallery } from './PresetGallery';
import { TimelinePreview } from './TimelinePreview';

type Props = { sections: EditorSection[]; initialSectionId?: string | null };

/**
 * Éditeur d'animations (page CMS #13, wireframe 05) : arborescence · réglages · aperçu et timeline.
 * Chaque changement est enregistré en brouillon (US-201 CA3) ; « Publier » publie la section sélectionnée.
 */
export function AnimationEditor({ sections, initialSectionId }: Props) {
  const { selected, edits, sectionEdits, reduced, replay, select, setBlock, setSectionEnabled, setReduced, triggerReplay, resetEdits } = useAnimationsStore();
  const [saving, startSave] = useTransition();
  const [publishing, startPublish] = useTransition();

  // Relecture serveur : les valeurs enregistrées remplacent les modifications locales.
  useEffect(() => resetEdits(), [sections, resetEdits]);

  const section = sections.find((s) => s.id === selected?.sectionId) ?? sections.find((s) => s.id === initialSectionId) ?? sections[0] ?? null;
  const block = section?.blocks.find((b) => b.key === selected?.key) ?? section?.blocks[0] ?? null;

  const stateOf = (sectionId: string, key: string): BlockState => {
    const own = edits[blockId(sectionId, key)];
    if (own) return own;
    const s = sections.find((x) => x.id === sectionId);
    return s?.blocks.find((b) => b.key === key)?.state ?? { preset: 'none', params: presets.none.defaults, enabled: true };
  };
  const enabledOf = (sectionId: string) => sectionEdits[sectionId] ?? sections.find((s) => s.id === sectionId)?.enabled ?? true;

  const motion = useMemo(() => {
    if (!section) return null;
    const states = Object.fromEntries(section.blocks.map((b) => [b.key, edits[blockId(section.id, b.key)] ?? b.state]));
    return previewMotion(section.kind, sectionEdits[section.id] ?? section.enabled, states, reduced);
  }, [section, edits, sectionEdits, reduced]);

  if (!section || !block || !motion) return <p className="text-sm text-muted-foreground">{t.treeEmpty}</p>;

  const state = stateOf(section.id, block.key);
  const sectionOn = enabledOf(section.id);
  const id = blockId(section.id, block.key);

  const persist = (next: BlockState) => {
    setBlock(id, next);
    startSave(async () => {
      const r = await saveAnimation({ sectionId: section.id, elementKey: block.key, preset: next.preset, params: next.params });
      if (!r.ok) toast.error(r.error.message);
    });
  };
  const setPreset = (preset: PresetKey) => persist({ ...state, preset, params: preset === state.preset ? state.params : { ...presets[preset].defaults } });
  const setParams = (params: MotionParams) => persist({ ...state, params });
  const toggleElement = (enabled: boolean) => {
    setBlock(id, { ...state, enabled });
    startSave(async () => {
      const r = await toggleAnimation({ sectionId: section.id, elementKey: block.key, enabled });
      if (!r.ok) toast.error(r.error.message);
    });
  };
  const toggleSection = (sectionId: string, enabled: boolean) => {
    setSectionEnabled(sectionId, enabled);
    startSave(async () => {
      const r = await toggleAnimation({ sectionId, enabled });
      if (!r.ok) toast.error(r.error.message);
    });
  };

  return (
    <div className="flex flex-col">
      <div className="grid gap-6 lg:grid-cols-[minmax(240px,300px)_minmax(300px,380px)_1fr]">
        <BlockTree
          sections={sections}
          selected={{ sectionId: section.id, key: block.key }}
          stateOf={stateOf}
          enabledOf={enabledOf}
          onSelect={select}
          onToggleSection={toggleSection}
        />
        <div className="flex flex-col gap-6">
          <header>
            <p className="text-xs text-muted-foreground">{section.label}</p>
            <h2 className="text-lg font-medium text-foreground">{block.label}</h2>
          </header>
          <PresetGallery value={state.preset} allowed={presetsFor(section.kind, block)} onChange={setPreset} />
          <ParamsPanel
            key={id}
            params={state.params}
            onPreview={(params) => setBlock(id, { ...state, params })}
            onCommit={setParams}
            disabled={state.preset === 'none'}
            enabled={state.enabled}
            onToggle={toggleElement}
            parentOff={!sectionOn}
          />
          {block.target === 'section' && <p className="text-xs text-muted-foreground">{t.sectionToggleHint}</p>}
        </div>
        <TimelinePreview
          kind={section.kind}
          motion={motion}
          selectedKey={block.target === 'element' ? block.key : null}
          reduced={reduced}
          replay={replay}
          onReplay={triggerReplay}
          onReduced={setReduced}
        />
      </div>

      <AfxPublishBar
        className="mt-6"
        status={section.pending ? 'DRAFT' : 'PUBLISHED'}
        saving={saving}
        previewHref={apiRoutes.previewEnable}
        onPublish={() => startPublish(async () => void reportPublish(await publishOne({ type: 'Animation', id: section.id })))}
        publishing={publishing}
        publishDisabledReason={section.pending ? null : t.nothingToPublish}
        extra={
          section.pending && (
            <AfxConfirmDialog
              title={t.discard}
              description={t.discardConfirm}
              tone="destructive"
              confirmLabel={t.discard}
              onConfirm={async () => {
                const r = await discardChange({ type: 'Animation', id: section.id });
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

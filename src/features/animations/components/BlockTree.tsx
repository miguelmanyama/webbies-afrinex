'use client';
import { EyeOff } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/core/utils/cn';
import { animationsCopy as t } from '../copy';
import type { EditorSection } from '../queries';
import { blockId, presetLabelOf, type BlockState } from '../rules';
import type { Selection } from '../store';

type Props = {
  sections: EditorSection[];
  selected: Selection | null;
  stateOf: (sectionId: string, key: string) => BlockState;
  enabledOf: (sectionId: string) => boolean;
  onSelect: (s: Selection) => void;
  onToggleSection: (sectionId: string, enabled: boolean) => void;
};

/** Arborescence : sections dans l'ordre du site, puis leurs éléments (US-200) ; interrupteur par section (US-204). */
export function BlockTree({ sections, selected, stateOf, enabledOf, onSelect, onToggleSection }: Props) {
  if (!sections.length) return <p className="text-sm text-muted-foreground">{t.treeEmpty}</p>;
  return (
    <nav aria-label={t.tree} className="flex flex-col gap-2">
      <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{t.tree}</h2>
      <ol className="flex flex-col gap-2">
        {sections.map((s) => {
          const on = enabledOf(s.id);
          const switchId = `anim-section-${s.id}`;
          return (
            <li key={s.id} className="rounded-md border border-border bg-surface">
              <div className="flex items-center gap-2 px-3 py-2">
                <span className="font-mono text-xs text-muted-foreground tabular-nums">{s.number}</span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{s.label}</span>
                {!s.visible && <EyeOff className="size-3.5 text-muted-foreground" aria-label={t.hidden} />}
                {s.pending && <span className="size-1.5 rounded-full bg-warning" aria-label={t.pending} />}
                <Switch id={switchId} checked={on} onCheckedChange={(v) => onToggleSection(s.id, v)} aria-label={`${t.sectionToggle} · ${s.label}`} />
              </div>
              <ul className={cn('flex flex-col border-t border-border py-1', !on && 'opacity-60')}>
                {s.blocks.map((b) => {
                  const state = stateOf(s.id, b.key);
                  const active = selected?.sectionId === s.id && selected.key === b.key;
                  const off = !on || !state.enabled;
                  return (
                    <li key={blockId(s.id, b.key)}>
                      <button
                        type="button"
                        aria-pressed={active}
                        onClick={() => onSelect({ sectionId: s.id, key: b.key })}
                        className={cn(
                          'flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          active ? 'bg-primary/10 font-medium text-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                        )}
                      >
                        <span className={cn('size-1.5 shrink-0 rounded-full', active ? 'bg-primary' : 'bg-border')} aria-hidden />
                        <span className="min-w-0 flex-1 truncate">{b.label}</span>
                        <span className={cn('shrink-0 text-xs', off && 'line-through')}>{presetLabelOf(state)}</span>
                        {b.pending && <span className="sr-only">{t.pending}</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

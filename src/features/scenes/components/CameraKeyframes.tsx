'use client';
import { ArrowDown, ArrowUp, Camera, Eye, Play, Square, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { SceneCamera } from '@/features/site/three/types';
import { scenesCopy as t } from '../copy';
import { MAX_CAMERAS } from '../rules';

type Props = {
  cameras: SceneCamera[];
  playing: boolean;
  disabled?: boolean;
  onSaveView: () => void;
  onReplace: (index: number) => void;
  onGoTo: (index: number) => void;
  onMove: (index: number, delta: -1 | 1) => void;
  onRemove: (index: number) => void;
  onPlay: () => void;
  onStop: () => void;
};

const fmt = (v: [number, number, number]) => v.map((n) => n.toFixed(1)).join(' · ');

/** Vues enregistrées du chapitre, modifiables (US-211 CA2), et lecture du parcours (CA3). */
export function CameraKeyframes({ cameras, playing, disabled, onSaveView, onReplace, onGoTo, onMove, onRemove, onPlay, onStop }: Props) {
  const full = cameras.length >= MAX_CAMERAS;
  return (
    <section className="flex flex-col gap-3" aria-labelledby="scene-cameras">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="scene-cameras" className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {t.cameras}
        </h2>
        <div className="ml-auto flex gap-2">
          <Button type="button" size="sm" onClick={onSaveView} disabled={disabled || full || playing} title={full ? t.camerasMax(MAX_CAMERAS) : undefined}>
            <Camera aria-hidden />
            {t.saveView}
          </Button>
          {playing ? (
            <Button type="button" size="sm" variant="outline" onClick={onStop}>
              <Square aria-hidden />
              {t.stopPath}
            </Button>
          ) : (
            <Button type="button" size="sm" variant="outline" onClick={onPlay} disabled={disabled || cameras.length < 2}>
              <Play aria-hidden />
              {t.playPath}
            </Button>
          )}
        </div>
      </div>
      {cameras.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.camerasEmpty}</p>
      ) : (
        <ol className="flex flex-col gap-1.5">
          {cameras.map((c, i) => (
            <li key={i} className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-surface px-3 py-2">
              <span className="text-sm font-medium text-foreground">{t.view(i + 1)}</span>
              <span className="font-mono text-[11px] text-muted-foreground">
                {fmt(c.position)} → {fmt(c.target)} · {c.fov}°
              </span>
              <span className="ml-auto flex items-center gap-0.5">
                <Button type="button" variant="ghost" size="icon-xs" onClick={() => onGoTo(i)} aria-label={`${t.goTo} ${t.view(i + 1)}`} disabled={playing}>
                  <Eye aria-hidden />
                </Button>
                <Button type="button" variant="ghost" size="icon-xs" onClick={() => onReplace(i)} aria-label={`${t.replaceView} · ${t.view(i + 1)}`} disabled={disabled || playing}>
                  <Camera aria-hidden />
                </Button>
                <Button type="button" variant="ghost" size="icon-xs" onClick={() => onMove(i, -1)} aria-label={`${t.moveUp} ${t.view(i + 1)}`} disabled={i === 0 || playing}>
                  <ArrowUp aria-hidden />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => onMove(i, 1)}
                  aria-label={`${t.moveDown} ${t.view(i + 1)}`}
                  disabled={i === cameras.length - 1 || playing}
                >
                  <ArrowDown aria-hidden />
                </Button>
                <Button type="button" variant="ghost" size="icon-xs" onClick={() => onRemove(i)} aria-label={`${t.remove} ${t.view(i + 1)}`} disabled={playing}>
                  <Trash2 aria-hidden />
                </Button>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

'use client';
import { useSyncExternalStore } from 'react';
import { budgets } from '@/config/budgets';
import { detectQuality, downgrade, isSustainedLowFps, type Quality } from './quality';

/**
 * Qualité adaptative côté navigateur (US-183, US-177 CA3) : un seul magasin par page,
 * initialisé par `MotionProvider`. Le rendu serveur (et l'hydratation) voit toujours `ready: false`
 * — la version simplifiée, complète — puis le navigateur active les effets s'ils sont permis.
 */
export type QualityState = {
  quality: Quality;
  reducedMotion: boolean;
  /** WebGL disponible (US-182 CA1). */
  webgl: boolean;
  ready: boolean;
};

const SERVER_STATE: QualityState = { quality: 'low', reducedMotion: false, webgl: false, ready: false };

let state: QualityState = SERVER_STATE;
const listeners = new Set<() => void>();

function set(next: Partial<QualityState>) {
  state = { ...state, ...next };
  const html = document.documentElement;
  html.dataset.quality = state.quality;
  html.dataset.reducedMotion = String(state.reducedMotion);
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useQuality = (): QualityState => useSyncExternalStore(subscribe, () => state, () => SERVER_STATE);

/** Lecture hors React (boucles d'animation). */
export const getQuality = (): QualityState => state;

type NavigatorHints = Navigator & {
  deviceMemory?: number;
  connection?: { effectiveType?: string; saveData?: boolean };
};

/** Nom du GPU, ou `null` si WebGL est indisponible. Le contexte de test est libéré aussitôt. */
function probeWebgl(): string | null {
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2') ?? canvas.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return null;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return renderer;
  } catch {
    return null;
  }
}

/** Rétrograde d'un niveau si la fréquence reste sous 40 fps pendant 3 s (CA4). */
function watchFps(): () => void {
  const samples: number[] = [];
  let raf = 0;
  let lastCheck = 0;
  const loop = (t: number) => {
    samples.push(t);
    const horizon = t - budgets.quality.lowFpsWindowMs - 1000;
    while (samples.length && samples[0]! < horizon) samples.shift();
    if (t - lastCheck > 1000) {
      lastCheck = t;
      if (state.quality !== 'low' && isSustainedLowFps(samples)) {
        set({ quality: downgrade(state.quality) });
        samples.length = 0;
      }
    }
    if (state.quality !== 'low') raf = requestAnimationFrame(loop);
  };
  // Onglet masqué : les images ne sont pas dessinées, la mesure n'aurait aucun sens.
  const onVisibility = () => {
    cancelAnimationFrame(raf);
    samples.length = 0;
    if (document.visibilityState === 'visible' && state.quality !== 'low') raf = requestAnimationFrame(loop);
  };
  // Laisser passer le chargement initial (décodage, hydratation) avant de mesurer.
  const start = window.setTimeout(() => (raf = requestAnimationFrame(loop)), 2500);
  document.addEventListener('visibilitychange', onVisibility);
  return () => {
    window.clearTimeout(start);
    cancelAnimationFrame(raf);
    document.removeEventListener('visibilitychange', onVisibility);
  };
}

let initialized = false;

/** Détection initiale + écoute de la préférence système (R11 : elle prime à tout moment). */
export function initQuality(): () => void {
  if (initialized) return () => undefined;
  initialized = true;
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  const nav = navigator as NavigatorHints;
  const renderer = probeWebgl();
  const compute = (reducedMotion: boolean): Quality =>
    detectQuality({
      reducedMotion,
      deviceMemory: nav.deviceMemory,
      hardwareConcurrency: nav.hardwareConcurrency,
      effectiveType: nav.connection?.effectiveType,
      saveData: nav.connection?.saveData,
      gpuRenderer: renderer,
    });

  set({ quality: compute(media.matches), reducedMotion: media.matches, webgl: renderer !== null, ready: true });
  const onChange = () => set({ quality: compute(media.matches), reducedMotion: media.matches });
  media.addEventListener('change', onChange);
  const stopFps = watchFps();
  return () => {
    initialized = false;
    media.removeEventListener('change', onChange);
    stopFps();
  };
}

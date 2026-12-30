'use client';
import { ArrowUpRight } from 'lucide-react';
import Image from 'next/image';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { budgets } from '@/config/budgets';
import { cn } from '@/core/utils/cn';
import { siteCopy } from '../copy';
import { distanceToRect, lerp, touchPool } from './project-pool';

export type ProjectItem = {
  id: string;
  title: string;
  description: string;
  year: number;
  url: string;
  host: string;
  /** Résultat du frame-check (US-111) : le site accepte l'affichage en iframe. */
  live: boolean;
  fallback: { type: 'IMAGE' | 'VIDEO'; url: string; posterUrl: string | null; alt: string };
};

type FrameStatus = 'loading' | 'ready' | 'failed';

const { maxConcurrent, preloadDistancePx, iframeTimeoutMs } = budgets.projectPreview;
/** Taille réelle du site dans l'iframe, réduite à l'échelle 0,35 dans la fenêtre (448 × 280). */
const FRAME = { width: 1280, height: 800, scale: 0.35 } as const;
const WINDOW = { width: FRAME.width * FRAME.scale, height: FRAME.height * FRAME.scale + 32 } as const;

function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mql = window.matchMedia(query);
      mql.addEventListener('change', cb);
      return () => mql.removeEventListener('change', cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

// ── Aperçu de secours (capture ou courte vidéo en boucle, sans son — US-054) ─────

function Fallback({ item, play }: { item: ProjectItem; play: boolean }) {
  if (item.fallback.type === 'VIDEO' && play) {
    return (
      <video
        className="absolute inset-0 size-full object-cover object-top"
        src={item.fallback.url}
        poster={item.fallback.posterUrl ?? undefined}
        autoPlay
        muted
        loop
        playsInline
        aria-hidden
      />
    );
  }
  const src = item.fallback.posterUrl ?? item.fallback.url;
  return src ? <Image src={src} alt="" fill sizes={`${WINDOW.width}px`} className="object-cover object-top" /> : null;
}

// ── Iframe isolée (US-052 CA4) ───────────────────────────────────────

function PreviewFrame({ item, visible, onStatus }: { item: ProjectItem; visible: boolean; onStatus: (id: string, s: FrameStatus) => void }) {
  const settled = useRef(false);
  useEffect(() => {
    // US-054 CA1 : pas de réponse en 4 s → l'aperçu de secours reste affiché.
    const t = setTimeout(() => {
      if (settled.current) return;
      settled.current = true;
      onStatus(item.id, 'failed');
    }, iframeTimeoutMs);
    return () => clearTimeout(t);
  }, [item.id, onStatus]);

  return (
    <iframe
      src={item.url}
      title={siteCopy.previewOf(item.title)}
      // Isolé : ni navigation de la page Afrinex (pas de allow-top-navigation), ni popups, ni formulaires.
      sandbox="allow-scripts allow-same-origin"
      referrerPolicy="no-referrer"
      loading="eager"
      tabIndex={-1}
      aria-hidden
      onLoad={() => {
        if (settled.current) return;
        settled.current = true;
        onStatus(item.id, 'ready');
      }}
      className={cn(
        'pointer-events-none absolute top-8 left-0 origin-top-left border-0 bg-background transition-opacity duration-(--duration-base)',
        visible ? 'opacity-100' : 'opacity-0',
      )}
      style={{ width: FRAME.width, height: FRAME.height, transform: `scale(${FRAME.scale})` }}
    />
  );
}

// ── Liste desktop + fenêtre d'aperçu ─────────────────────────────────

function DesktopList({ items, enabled, reduced, className }: { items: ProjectItem[]; enabled: boolean; reduced: boolean; className?: string }) {
  const [hovered, setHovered] = useState<string | null>(null);
  const [pool, setPool] = useState<string[]>([]);
  const [status, setStatus] = useState<Record<string, FrameStatus>>({});
  const listRef = useRef<HTMLOListElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const pos = useRef({ x: 0, y: 0 });
  const raf = useRef<number | null>(null);

  const onStatus = useCallback((id: string, s: FrameStatus) => setStatus((prev) => ({ ...prev, [id]: s })), []);

  const poolRef = useRef<string[]>([]);
  const addToPool = useCallback((ids: string[]) => {
    const prev = poolRef.current;
    const next = touchPool(prev, ids, maxConcurrent);
    if (next === prev) return;
    poolRef.current = next;
    setPool(next);
    // Un projet qui revient dans le lot recommence son chargement.
    setStatus((s) => {
      const copy = { ...s };
      for (const id of next) if (!prev.includes(id)) copy[id] = 'loading';
      return copy;
    });
  }, []);

  // US-053 : préchargement à moins de 120 px du curseur, calculé une fois par frame au plus.
  useEffect(() => {
    if (!enabled) return;
    let scheduled = false;
    function check() {
      scheduled = false;
      const list = listRef.current;
      if (!list) return;
      const { x, y } = pointer.current;
      const near: string[] = [];
      list.querySelectorAll<HTMLElement>('[data-project-id]').forEach((row) => {
        const id = row.dataset.projectId!;
        if (row.dataset.live === 'true' && distanceToRect(x, y, row.getBoundingClientRect()) < preloadDistancePx) near.push(id);
      });
      addToPool(near);
    }
    function onMove(e: PointerEvent) {
      pointer.current = { x: e.clientX, y: e.clientY };
      if (!scheduled) {
        scheduled = true;
        requestAnimationFrame(check);
      }
    }
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [enabled, addToPool]);

  // US-052 CA2 : la fenêtre suit le curseur avec inertie (lerp 0,12) ; le curseur contextuel suit directement.
  useEffect(() => {
    if (!hovered) return;
    const factor = reduced ? 1 : 0.12;
    function tick() {
      const { x, y } = pointer.current;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const tx = Math.min(x + 28, vw - WINDOW.width - 16);
      const ty = Math.max(16, Math.min(y - WINDOW.height / 2, vh - WINDOW.height - 16));
      pos.current = { x: lerp(pos.current.x, tx, factor), y: lerp(pos.current.y, ty, factor) };
      if (windowRef.current) windowRef.current.style.transform = `translate3d(${pos.current.x}px, ${pos.current.y}px, 0)`;
      if (cursorRef.current) cursorRef.current.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
      raf.current = requestAnimationFrame(tick);
    }
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [hovered, reduced]);

  const current = items.find((i) => i.id === hovered) ?? null;
  const showLive = current?.live && status[current.id] === 'ready';

  return (
    <div className={className}>
      <ol
        ref={listRef}
        className="border-t border-border [&:has(a:hover)_a:not(:hover)]:text-subtle-foreground [&:has(a:hover)_a:not(:hover)_*]:text-subtle-foreground"
      >
        {items.map((item, i) => (
          <li key={item.id}>
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              data-project-id={item.id}
              data-live={item.live}
              onPointerEnter={(e) => {
                pointer.current = { x: e.clientX, y: e.clientY };
                if (!hovered) pos.current = { x: e.clientX + 28, y: e.clientY - WINDOW.height / 2 };
                setHovered(item.id);
                if (item.live) addToPool([item.id]);
              }}
              onPointerLeave={() => setHovered((h) => (h === item.id ? null : h))}
              className={cn(
                'group grid grid-cols-[3rem_1fr_auto] items-baseline gap-6 border-b border-border py-7 transition-colors duration-(--duration-base) lg:grid-cols-[3rem_minmax(0,1.2fr)_minmax(0,1fr)_auto]',
                enabled && 'cursor-none',
              )}
            >
              <span className="font-mono text-xs text-subtle-foreground">{String(i + 1).padStart(2, '0')}</span>
              <span className="display text-display-sm text-foreground transition-[font-style] group-hover:italic group-focus-visible:italic md:text-display-md">
                {item.title}
                <span className="sr-only"> {siteCopy.opensNewTab}</span>
              </span>
              <span className="hidden text-sm text-muted-foreground lg:block">{item.description}</span>
              <span className="font-mono text-sm text-muted-foreground">{item.year}</span>
            </a>
          </li>
        ))}
      </ol>

      {enabled && (
        <>
          {/* Fenêtre d'aperçu (US-052) : fondu + échelle 0,92 → 1 en 320 ms. */}
          <div
            ref={windowRef}
            aria-hidden
            className="pointer-events-none fixed top-0 left-0 z-50"
            style={{ width: WINDOW.width, height: WINDOW.height }}
          >
            <div
              className={cn(
                'relative size-full overflow-hidden rounded-lg border border-border-strong bg-surface shadow-cine transition-[opacity,scale] duration-[320ms] ease-cine',
                current ? 'scale-100 opacity-100' : 'scale-[0.92] opacity-0',
              )}
            >
              <div className="flex h-8 items-center gap-2 border-b border-border bg-surface-2 px-3">
                <span className="size-2 rounded-full bg-border-strong" />
                <span className="truncate font-mono text-[11px] text-muted-foreground">{current?.host}</span>
                {current && (
                  <span
                    className={cn('ml-auto font-mono text-[10px] tracking-wider uppercase', showLive ? 'text-success' : 'text-subtle-foreground')}
                  >
                    {showLive ? 'Live' : 'Aperçu'}
                  </span>
                )}
              </div>
              <div className="absolute inset-x-0 top-8 bottom-0">{current && <Fallback item={current} play />}</div>
              {pool.map((id) => {
                const item = items.find((i) => i.id === id);
                return item ? <PreviewFrame key={id} item={item} visible={hovered === id && status[id] === 'ready'} onStatus={onStatus} /> : null;
              })}
            </div>
          </div>

          {/* Curseur contextuel « Voir le site » (US-052 CA3). */}
          <div
            ref={cursorRef}
            aria-hidden
            className={cn(
              'pointer-events-none fixed top-0 left-0 z-50 rounded-full bg-bone px-3.5 py-1.5 text-xs font-semibold text-inverse-foreground transition-opacity duration-(--duration-fast)',
              current ? 'opacity-100' : 'opacity-0',
            )}
          >
            {siteCopy.viewSite}
          </div>
        </>
      )}
    </div>
  );
}

// ── Cartes mobiles (US-055 : aucun site chargé en direct) ────────────

function MobileCards({ items, className }: { items: ProjectItem[]; className?: string }) {
  return (
    <ul className={cn('grid gap-8 sm:grid-cols-2', className)}>
      {items.map((item) => {
        const thumb = item.fallback.posterUrl ?? (item.fallback.type === 'IMAGE' ? item.fallback.url : null);
        return (
          <li key={item.id}>
            <a href={item.url} target="_blank" rel="noopener noreferrer" className="group flex flex-col gap-3">
              <span className="relative block aspect-video overflow-hidden rounded-md border border-border bg-surface-2">
                {thumb && (
                  <Image src={thumb} alt={item.fallback.alt} fill sizes="(min-width: 640px) 50vw, 100vw" className="object-cover object-top" />
                )}
              </span>
              <span className="display text-display-sm text-foreground">{item.title}</span>
              <span className="text-sm text-muted-foreground">{[item.description, item.year].filter(Boolean).join(' · ')}</span>
              <span className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent-text">
                {siteCopy.viewSite}
                <ArrowUpRight className="size-4" aria-hidden />
                <span className="sr-only">{siteCopy.opensNewTab}</span>
              </span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Liste des projets : version desktop avec aperçu au survol (pointeur précis, ≥ 900 px)
 * ou cartes statiques (tactile ou < 900 px — US-055). Le choix d'affichage est fait en CSS
 * (aucun saut au chargement) ; les iframes ne sont montées qu'au survol ou à l'approche, donc jamais sur mobile.
 */
export function ProjectList({ items }: { items: ProjectItem[] }) {
  const desktop = useMediaQuery('(min-width: 900px) and (pointer: fine)');
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  return (
    <>
      <MobileCards items={items} className="min-[900px]:pointer-fine:hidden" />
      <DesktopList items={items} enabled={desktop} reduced={reduced} className="hidden min-[900px]:pointer-fine:block" />
    </>
  );
}

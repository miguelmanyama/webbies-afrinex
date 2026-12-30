'use client';
import dynamic from 'next/dynamic';
import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/core/utils/cn';
import { RichTitle } from '../components/RichTitle';
import { SiteMedia } from '../components/SiteMedia';
import { siteCopy } from '../copy';
import type { MediaAsset, MediaMap } from '../media';
import { AdaptiveVideo } from '../motion/AdaptiveVideo';
import { Animate } from '../motion/Animate';
import { gsap, ScrollTrigger } from '../motion/gsap';
import { qualityCaps } from '../motion/quality';
import type { SectionMotion } from '../motion/resolve';
import { useSmoothScroll } from '../motion/SmoothScroll';
import { activeChapter, chapterFrame, chapterScrollOffset, STORY } from '../motion/story';
import { getQuality, useQuality } from '../motion/use-quality';
import type { SectionData } from '../schema';
import { SceneFallback } from '../three/SceneFallback';
import type { SiteScene } from '../three/types';

/** Canevas 3D : bibliothèques three/R3F chargées seulement à l'approche du chapitre (US-184 CA2). */
const SceneCanvas = dynamic(() => import('../three/SceneCanvas').then((m) => m.SceneCanvas), { ssr: false });

export type StoryChapter = {
  id: string;
  anchor: string;
  data: SectionData<'CHAPTER'>;
  motion: SectionMotion;
  scene: SiteScene | null;
};

type Props = { id: string; chapters: StoryChapter[]; media: MediaMap };

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Récit en chapitres (US-172 → US-177). Le serveur rend la **version simplifiée** (chapitres empilés,
 * images fixes, tout le texte — US-177) ; le navigateur la remplace par la narration épinglée si la
 * qualité le permet, qu'aucune réduction des mouvements n'est demandée (R11) et qu'un chapitre au
 * moins garde le preset « Épinglage » actif.
 */
export function ChapterStory({ id, chapters, media }: Props) {
  const { ready, reducedMotion, quality } = useQuality();
  const immersive =
    ready && !reducedMotion && qualityCaps(quality).immersive && chapters.some((c) => c.motion.enabled && c.motion.section.preset === 'pin');
  return immersive ? <PinnedStory id={id} chapters={chapters} media={media} /> : <StackedChapters id={id} chapters={chapters} media={media} />;
}

// ── Version simplifiée (US-177) ───────────────────────────────────────

function chapterMedia(c: StoryChapter, media: MediaMap): MediaAsset | undefined {
  // US-182 CA2 : sans 3D, le rendu de secours de la scène remplace le visuel du chapitre.
  const id = c.scene?.fallbackMediaId ?? c.data.mediaId;
  return id ? media[id] : undefined;
}

function StackedChapters({ id, chapters, media }: Props) {
  const total = chapters.length;
  return (
    <div id={id}>
      {chapters.map((c, i) => (
        <Animate key={c.id} motion={c.motion}>
          <section id={c.anchor} aria-labelledby={`${c.anchor}-title`} className="relative isolate flex min-h-[80svh] items-end overflow-hidden border-t border-border">
            <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden">
              <div data-anim="media" className="absolute inset-0">
                <SiteMedia asset={chapterMedia(c, media)} sizes="100vw" />
              </div>
              <div className="absolute inset-0 bg-background/60" />
            </div>
            <div className="mx-auto w-full max-w-7xl px-5 py-20 md:px-10 md:py-28">
              <p className="mb-6 flex items-baseline gap-4">
                <span className="display text-display-md text-accent-text">{pad(c.data.index ?? i + 1)}</span>
                <span className="eyebrow">{c.data.label}</span>
                <span className="eyebrow ml-auto text-subtle-foreground min-[900px]:hidden">
                  {i + 1} / {total}
                </span>
              </p>
              <div data-anim="title">
                <RichTitle id={`${c.anchor}-title`} text={c.data.title} className="max-w-4xl text-display-md text-foreground md:text-display-xl" />
              </div>
              {c.data.paragraph && (
                <p data-anim="paragraph" className="mt-6 max-w-2xl text-base text-muted-foreground md:text-lg">
                  {c.data.paragraph}
                </p>
              )}
            </div>
          </section>
        </Animate>
      ))}
    </div>
  );
}

// ── Narration épinglée (US-172 → US-176) ─────────────────────────────

function PinnedStory({ id, chapters, media }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const progress = useMemo(() => chapters.map(() => ({ current: 0 })), [chapters]);
  const { quality, webgl } = useQuality();
  const caps = qualityCaps(quality);
  const { scrollTo } = useSmoothScroll();
  const [active, setActive] = useState(0);
  /** Chapitres dont la scène 3D peut être chargée (un écran avant, US-184 CA2). */
  const [near, setNear] = useState<Set<number>>(() => new Set());
  const total = chapters.length;

  useEffect(() => {
    const el = root.current;
    const st = stage.current;
    if (!el || !st) return;
    const panels = Array.from(st.querySelectorAll<HTMLElement>('[data-chapter]'));
    const textState = panels.map(() => ({ title: false, paragraph: false }));
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    let current = 0;
    let lastActive = -1;
    const nearSet = new Set<number>();

    const fade = (node: Element | null, on: boolean) => {
      if (node) gsap.to(node, { autoAlpha: on ? 1 : 0, y: on ? 0 : 16, duration: STORY.textFadeS, ease: 'power2.out', overwrite: true });
    };

    const render = () => {
      const layers = getQuality().quality === 'high' ? 3 : 2; // US-183 CA2 : 2 plans en qualité moyenne
      panels.forEach((panel, i) => {
        const f = chapterFrame(current, total, i);
        progress[i]!.current = f.local;
        panel.style.visibility = f.visible ? 'visible' : 'hidden';
        panel.style.zIndex = String(f.reveal < 1 ? 2 : 1);
        panel.style.clipPath = f.reveal >= 1 ? 'none' : `inset(${((1 - f.reveal) * 100).toFixed(2)}% 0 0 0)`;
        if (!f.visible) return;
        const back = panel.querySelector<HTMLElement>('[data-layer="back"]');
        const mid = panel.querySelector<HTMLElement>('[data-layer="mid"]');
        const front = panel.querySelector<HTMLElement>('[data-layer="front"]');
        // translate3d / scale uniquement : aucune propriété qui déclenche la mise en page (US-173).
        const px = pointer.x * STORY.pointerPx;
        const py = pointer.y * STORY.pointerPx;
        if (back) back.style.transform = `translate3d(${(-px * 0.35).toFixed(2)}px, ${(-f.local * 40 - py * 0.35).toFixed(2)}px, 0) scale(${f.scale.toFixed(4)})`;
        if (mid) mid.style.transform = layers === 3 ? `translate3d(${(-px * 0.65).toFixed(2)}px, ${(-f.local * 110 - py * 0.65).toFixed(2)}px, 0)` : 'none';
        if (front) front.style.transform = `translate3d(${(-px).toFixed(2)}px, ${(-f.local * 160 - py).toFixed(2)}px, 0)`;

        const motion = chapters[i]!.motion;
        const titleOn = motion.elements.title?.enabled ? f.titleOn : f.visible;
        const paragraphOn = motion.elements.paragraph?.enabled ? f.paragraphOn : f.visible;
        const s = textState[i]!;
        if (s.title !== titleOn) fade(panel.querySelector('[data-story="title"]'), (s.title = titleOn));
        if (s.paragraph !== paragraphOn) fade(panel.querySelector('[data-story="paragraph"]'), (s.paragraph = paragraphOn));
      });
      const a = activeChapter(current, total);
      if (a !== lastActive) {
        lastActive = a;
        setActive(a);
      }
    };

    // Textes masqués au départ : ils apparaissent aux seuils de progression.
    panels.forEach((p) => p.querySelectorAll('[data-story]').forEach((n) => gsap.set(n, { autoAlpha: 0, y: 16 })));

    const trigger = ScrollTrigger.create({
      trigger: el,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => {
        current = self.progress;
        render();
      },
      onRefresh: (self) => {
        current = self.progress;
        render();
      },
    });

    // Approche des scènes : un écran avant le début de leur chapitre.
    const approach = ScrollTrigger.create({
      trigger: el,
      start: 'top bottom',
      end: 'bottom top',
      onUpdate: () => {
        const top = el.getBoundingClientRect().top;
        const step = STORY.stepScreens * window.innerHeight;
        let changed = false;
        chapters.forEach((c, i) => {
          if (!c.scene || nearSet.has(i)) return;
          if (top + i * step < window.innerHeight * 2) {
            nearSet.add(i);
            changed = true;
          }
        });
        if (changed) setNear(new Set(nearSet));
      },
    });

    // Suivi du curseur ± 8 px (US-173 CA3), desktop seulement, lissé à chaque image.
    const fine = window.matchMedia('(pointer: fine)').matches;
    const onPointer = (e: PointerEvent) => {
      pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const tick = () => {
      const dx = pointer.tx - pointer.x;
      const dy = pointer.ty - pointer.y;
      if (Math.abs(dx) + Math.abs(dy) < 0.001) return;
      pointer.x += dx * 0.08;
      pointer.y += dy * 0.08;
      if (trigger.isActive) render();
    };
    if (fine) {
      window.addEventListener('pointermove', onPointer, { passive: true });
      gsap.ticker.add(tick);
    }
    render();

    return () => {
      trigger.kill();
      approach.kill();
      if (fine) {
        window.removeEventListener('pointermove', onPointer);
        gsap.ticker.remove(tick);
      }
      panels.forEach((p) => p.querySelectorAll('[data-story]').forEach((n) => gsap.killTweensOf(n)));
    };
  }, [chapters, progress, total]);

  const goTo = (i: number) => {
    const el = root.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    scrollTo(top + chapterScrollOffset(i, window.innerHeight), { duration: STORY.railScrollS });
  };

  return (
    <div id={id} ref={root} className="relative" style={{ height: `${total * STORY.stepScreens * 100 + 100}svh` }}>
      {/* Ancres #chapitre-n au début de chaque chapitre (menu, liens directs). */}
      {chapters.map((c, i) => (
        <span key={c.id} id={c.anchor} aria-hidden className="absolute left-0 h-px w-px" style={{ top: `${(i + STORY.railLanding) * STORY.stepScreens * 100}svh` }} />
      ))}

      <div ref={stage} className="sticky top-0 h-svh overflow-hidden border-t border-border bg-background">
        {chapters.map((c, i) => {
          const asset = chapterMedia(c, media);
          const showScene = Boolean(c.scene) && caps.scene3d && webgl && near.has(i);
          return (
            <section
              key={c.id}
              data-chapter={i}
              aria-labelledby={`${c.anchor}-title`}
              className="absolute inset-0 isolate overflow-hidden bg-background"
              style={{ visibility: i === 0 ? 'visible' : 'hidden' }}
            >
              <div data-layer="back" aria-hidden className="absolute -inset-[4%] will-change-transform">
                {c.scene && showScene ? (
                  <SceneCanvas scene={c.scene} progress={progress[i]!} dpr={caps.dpr} fallback={<SceneFallback asset={asset} />} />
                ) : asset?.type === 'VIDEO' ? (
                  <AdaptiveVideo asset={asset} mode="scrub" progress={progress[i]} />
                ) : (
                  <SiteMedia asset={asset} sizes="100vw" />
                )}
              </div>
              <div className="pointer-events-none absolute inset-0 bg-background/50" />
              <div data-layer="mid" aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-end pr-[6vw] will-change-transform">
                <span className="display text-[34vw] leading-none text-foreground/[0.06] select-none md:text-[22vw]">{pad(c.data.index ?? i + 1)}</span>
              </div>
              <div data-layer="front" className="relative flex h-full items-end will-change-transform">
                {/* `pl-40!` : la variante arbitraire min-[900px] est émise avant `md:` et perdait contre `md:px-10` (texte sous le rail). */}
                <div className="mx-auto w-full max-w-7xl px-5 pb-[14svh] md:px-10 min-[900px]:pl-40!">
                  <p className="mb-6 flex items-baseline gap-4">
                    <span className="display text-display-md text-accent-text md:text-display-lg">{pad(c.data.index ?? i + 1)}</span>
                    <span className="eyebrow">{c.data.label}</span>
                    {/* US-174 CA3 : compteur sous 900 px. */}
                    <span className="eyebrow ml-auto text-subtle-foreground min-[900px]:hidden">
                      {i + 1} / {total}
                    </span>
                  </p>
                  <div data-story="title">
                    <RichTitle id={`${c.anchor}-title`} text={c.data.title} className="max-w-4xl text-display-md text-foreground md:text-display-xl" />
                  </div>
                  {c.data.paragraph && (
                    <p data-story="paragraph" className="mt-6 max-w-2xl text-base text-muted-foreground md:text-lg">
                      {c.data.paragraph}
                    </p>
                  )}
                </div>
              </div>
            </section>
          );
        })}

        <ChapterRail chapters={chapters} active={active} onSelect={goTo} />
      </div>
    </div>
  );
}

/** Rail de progression desktop (US-174) : chapitre en cours mis en avant, chapitres passés distingués. */
function ChapterRail({ chapters, active, onSelect }: { chapters: StoryChapter[]; active: number; onSelect: (i: number) => void }) {
  return (
    <nav aria-label={siteCopy.chapterRail} className="absolute top-1/2 left-6 z-10 hidden -translate-y-1/2 min-[900px]:block">
      <ol className="flex flex-col gap-1">
        {chapters.map((c, i) => {
          const state = i === active ? 'current' : i < active ? 'past' : 'next';
          return (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => onSelect(i)}
                aria-current={state === 'current' ? 'step' : undefined}
                className={cn(
                  'group flex items-center gap-3 rounded-sm py-1.5 pr-2 text-left font-mono text-[11px] tracking-widest uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                  state === 'current' ? 'text-foreground' : state === 'past' ? 'text-muted-foreground' : 'text-subtle-foreground hover:text-muted-foreground',
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    'h-px transition-all duration-(--duration-base) ease-cine',
                    state === 'current' ? 'w-10 bg-primary' : state === 'past' ? 'w-6 bg-muted-foreground' : 'w-4 bg-border-strong',
                  )}
                />
                <span>{pad(c.data.index ?? i + 1)}</span>
                <span className={cn('transition-opacity', state === 'current' ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100')}>
                  {c.data.label}
                </span>
                {state === 'past' && <span className="sr-only">{siteCopy.chapterPast}</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

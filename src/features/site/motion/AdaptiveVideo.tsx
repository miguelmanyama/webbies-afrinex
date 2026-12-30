'use client';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/core/utils/cn';
import type { MediaAsset } from '../media';
import { ScrollTrigger } from './gsap';
import { qualityCaps } from './quality';
import { useQuality } from './use-quality';

type Props = {
  asset: MediaAsset;
  className?: string;
  /** Texte alternatif ; sans libellé, la vidéo est décorative. */
  label?: string;
  /** Poster de remplacement (image choisie à part dans le CMS). */
  posterUrl?: string | null;
  /**
   * `loop` : lecture automatique muette en boucle.
   * `scrub` : la position de lecture suit la progression de scroll du bloc (US-176).
   */
  mode?: 'loop' | 'scrub';
  /** Mode `scrub` : progression fournie par le parent (0 → 1), sinon celle du bloc parent `<section>`. */
  progress?: { current: number };
  /** Au-dessus de la ligne de flottaison : chargement sans attendre l'approche. */
  eager?: boolean;
};

/**
 * Vidéo adaptée à l'appareil (US-183, US-184) :
 * - le rendu serveur ne montre que le poster (aucun octet de vidéo avant l'hydratation, US-030 CA2) ;
 * - la source est choisie selon la qualité : `desktop.mp4`, `mobile.mp4` (qualité moyenne ou < 900 px),
 *   ou aucune (qualité basse, réduction des mouvements : image fixe — US-176 CA3, R12) ;
 * - chargement à l'approche (un écran avant) et pause hors écran.
 */
export function AdaptiveVideo({ asset, className, label, posterUrl, mode = 'loop', progress, eager }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const { ready, quality, reducedMotion } = useQuality();
  const [near, setNear] = useState(Boolean(eager));
  const poster = posterUrl ?? asset.posterUrl ?? undefined;
  const variant = qualityCaps(quality).videoVariant;
  const playable = ready && !reducedMotion && variant !== 'poster';
  const src = !playable || !near
    ? null
    : variant === 'mobile' || (typeof window !== 'undefined' && window.innerWidth < 900)
      ? (asset.mobileUrl ?? asset.desktopUrl)
      : asset.desktopUrl;

  // Approche du bloc : un écran avant (US-184 CA2) ; lecture suspendue hors écran.
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return setNear(true);
    const io = new IntersectionObserver(([e]) => {
      if (e?.isIntersecting) setNear(true);
      if (mode === 'loop' && el.src) void (e?.isIntersecting ? el.play().catch(() => undefined) : el.pause());
    }, { rootMargin: '100% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [mode]);

  // Lecture liée au scroll, en avant comme en arrière (US-176 CA1).
  useEffect(() => {
    const el = ref.current;
    if (mode !== 'scrub' || !el || !src) return;
    let raf = 0;
    let shown = -1;
    const seek = (p: number) => {
      if (!el.duration || Number.isNaN(el.duration)) return;
      const t = Math.min(el.duration - 0.05, Math.max(0, p * el.duration));
      if (Math.abs(t - shown) > 1 / 30) {
        shown = t;
        el.currentTime = t;
      }
    };
    if (progress) {
      const loop = () => {
        seek(progress.current);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      return () => cancelAnimationFrame(raf);
    }
    const st = ScrollTrigger.create({
      trigger: el.closest('section') ?? el,
      start: 'top bottom',
      end: 'bottom top',
      onUpdate: (self) => seek(self.progress),
    });
    return () => st.kill();
  }, [mode, progress, src]);

  return (
    <video
      ref={ref}
      className={cn('absolute inset-0 size-full object-cover', className)}
      poster={poster}
      src={src ?? undefined}
      autoPlay={mode === 'loop' && Boolean(src)}
      muted
      loop={mode === 'loop'}
      playsInline
      preload={src ? 'auto' : 'none'}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
    />
  );
}

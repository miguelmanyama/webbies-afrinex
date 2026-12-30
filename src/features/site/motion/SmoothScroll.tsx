'use client';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { gsap, ScrollTrigger } from './gsap';
import { initQuality, useQuality } from './use-quality';

/**
 * Défilement fluide et inertiel (US-170) : Lenis synchronisé avec GSAP ScrollTrigger.
 * - Molette, pavé tactile et doigt lissés (`syncTouch`) — CA1 ; ancres lissées — CA2.
 * - Réduction des mouvements : aucun Lenis, défilement natif du navigateur (CA3, R11).
 * - Le clavier (Espace, flèches, Page suivante) fait défiler nativement : Lenis suit la position (CA4).
 */
type ScrollToTarget = number | string | HTMLElement;
type SmoothScrollApi = { scrollTo: (target: ScrollToTarget, opts?: { duration?: number; offset?: number }) => void };

const SmoothScrollContext = createContext<SmoothScrollApi>({ scrollTo: () => undefined });

export const useSmoothScroll = () => useContext(SmoothScrollContext);

/** Courbe « cinéma » (expo sortante) commune aux défilements programmés. */
const easeOutExpo = (t: number) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t));

function nativeScroll(target: ScrollToTarget, offset: number, smooth: boolean) {
  const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : typeof target === 'number' ? null : target;
  const top = typeof target === 'number' ? target : el ? el.getBoundingClientRect().top + window.scrollY : null;
  if (top !== null) window.scrollTo({ top: top + offset, behavior: smooth ? 'smooth' : 'auto' });
}

export function SmoothScroll({ children }: { children: ReactNode }) {
  const { ready, reducedMotion } = useQuality();
  const lenis = useRef<Lenis | null>(null);

  useEffect(() => initQuality(), []);

  useEffect(() => {
    if (!ready || reducedMotion) return;
    const instance = new Lenis({
      autoRaf: false,
      syncTouch: true,
      anchors: { duration: 1.2, easing: easeOutExpo },
      lerp: 0.1,
    });
    lenis.current = instance;
    instance.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => instance.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      instance.destroy();
      lenis.current = null;
    };
  }, [ready, reducedMotion]);

  const scrollTo = useCallback<SmoothScrollApi['scrollTo']>(
    (target, opts = {}) => {
      const offset = opts.offset ?? 0;
      if (lenis.current) lenis.current.scrollTo(target, { duration: opts.duration ?? 1.2, offset, easing: easeOutExpo });
      else nativeScroll(target, offset, !reducedMotion);
    },
    [reducedMotion],
  );

  const api = useMemo(() => ({ scrollTo }), [scrollTo]);
  return <SmoothScrollContext.Provider value={api}>{children}</SmoothScrollContext.Provider>;
}

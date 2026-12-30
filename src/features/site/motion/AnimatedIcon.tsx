'use client';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/core/utils/cn';
import { gsap } from './gsap';
import { useQuality } from './use-quality';

/** Lecteur Lottie chargé en différé (US-178) : jamais dans le bundle initial. */
const DotLottieReact = dynamic(
  () =>
    import('@lottiefiles/dotlottie-react').then((m) => {
      m.setWasmUrl(LOTTIE_WASM_URL); // moteur servi par le site (CSP : aucun CDN tiers)
      return m.DotLottieReact;
    }),
  { ssr: false },
);

const LOTTIE_WASM_URL = '/lottie/dotlottie-player.wasm';

type DotLottie = { play: () => void; stop: () => void; setFrame: (f: number) => void; totalFrames: number; addEventListener: (e: string, cb: () => void) => void };

type Props = {
  /** Icône statique (SVG) : état final et repli (CA3, CA4). */
  children: ReactNode;
  /** Animation Lottie facultative (`.lottie` ou JSON). Sans source, le tracé de l'icône s'anime. */
  lottieSrc?: string | null;
  className?: string;
};

const SHAPES = 'path, line, polyline, polygon, circle, rect, ellipse';

/**
 * Icône animée (US-178) :
 * - jouée une fois à son premier passage dans l'écran (CA1), rejouée au survol de la carte
 *   qui la contient (`[data-icon-hover]`, CA2) ;
 * - réduction des mouvements : état final affiché d'emblée (CA3) ;
 * - Lottie indisponible ou en échec : l'icône statique reste affichée (CA4).
 */
export function AnimatedIcon({ children, lottieSrc, className }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const player = useRef<DotLottie | null>(null);
  const { ready, reducedMotion } = useQuality();
  const animated = ready && !reducedMotion;
  const [lottieReady, setLottieReady] = useState(false);
  const [lottieFailed, setLottieFailed] = useState(false);
  const useLottie = Boolean(lottieSrc) && animated && !lottieFailed;

  useEffect(() => {
    const el = ref.current;
    if (!el || !animated) return;
    const shapes = Array.from(el.querySelectorAll<SVGGeometryElement>(`svg ${SHAPES}`));
    // Tracé : chaque forme est normalisée (pathLength = 1) puis dessinée.
    const draw = () => {
      if (player.current) {
        player.current.stop();
        player.current.play();
        return;
      }
      if (!shapes.length) return;
      shapes.forEach((s) => s.setAttribute('pathLength', '1'));
      gsap.fromTo(shapes, { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.9, ease: 'expo.out', stagger: 0.06, overwrite: true });
    };
    let played = false;
    const io = new IntersectionObserver(([e]) => {
      if (e?.isIntersecting && !played) {
        played = true;
        draw();
        io.disconnect();
      }
    }, { rootMargin: '0px 0px -10% 0px' });
    io.observe(el);
    const card = el.closest<HTMLElement>('[data-icon-hover]');
    card?.addEventListener('pointerenter', draw);
    return () => {
      io.disconnect();
      card?.removeEventListener('pointerenter', draw);
      gsap.killTweensOf(shapes);
      shapes.forEach((s) => s.removeAttribute('style'));
    };
  }, [animated, lottieReady]);

  return (
    <span ref={ref} className={cn('relative inline-flex', className)}>
      <span className={cn('inline-flex size-full', useLottie && lottieReady && 'invisible')}>{children}</span>
      {useLottie && lottieSrc && (
        <span aria-hidden className="absolute inset-0">
          <DotLottieReact
            src={lottieSrc}
            autoplay={false}
            loop={false}
            dotLottieRefCallback={(instance) => {
              const p = instance as unknown as DotLottie | null;
              player.current = p;
              if (!p) return;
              p.addEventListener('load', () => setLottieReady(true));
              p.addEventListener('loadError', () => {
                player.current = null;
                setLottieFailed(true);
              });
            }}
          />
        </span>
      )}
    </span>
  );
}

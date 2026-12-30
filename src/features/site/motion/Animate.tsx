'use client';
import { useRef, type ReactNode } from 'react';
import { gsap, SplitText, useGSAP } from './gsap';
import type { SectionMotion } from './resolve';
import { animateSection } from './timeline';
import { useQuality } from './use-quality';

type Props = { motion: SectionMotion; children: ReactNode };

/**
 * Applique les réglages d'animation d'une section à ses éléments `[data-anim]` (US-171).
 * Le contenu est rendu par le serveur dans son état final : sans JavaScript, en réduction des
 * mouvements (R11, US-171 CA4) ou en qualité basse (US-177), rien ne bouge et tout est lisible.
 * `display: contents` : le conteneur n'influence pas la mise en page de la section.
 */
export function Animate({ motion, children }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const { ready, reducedMotion, quality } = useQuality();
  const active = ready && !reducedMotion && quality !== 'low' && motion.enabled;

  useGSAP(
    () => {
      if (!active || !root.current) return;
      animateSection(root.current, motion, { gsap, SplitText, scroll: true });
    },
    { scope: root, dependencies: [active, motion], revertOnUpdate: true },
  );

  return (
    <div ref={root} className="contents">
      {children}
    </div>
  );
}

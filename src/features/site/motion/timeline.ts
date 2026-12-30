import { clampParam, easings } from '@/config/motion/bounds';
import { MASK_LINE_STAGGER_MS, STAGGER_MS } from '@/config/motion/elements';
import type { ResolvedMotion, SectionMotion } from './resolve';

/**
 * Traduction des réglages d'animation en tweens GSAP (US-171). Les bornes sont **réappliquées**
 * côté client (R10) : un contenu corrompu ne peut pas produire une animation hors limites.
 * Les fonctions `*Vars` sont pures (testées) ; `animateSection` pilote le DOM.
 */
type GsapLike = typeof import('gsap').gsap;
type SplitTextLike = typeof import('gsap/SplitText').SplitText;

export type Timing = { duration: number; delay: number; ease: string };

/** Millisecondes bornées → secondes GSAP. */
export function timing(m: ResolvedMotion): Timing {
  return {
    duration: clampParam('duration', m.duration) / 1000,
    delay: clampParam('delay', m.delay) / 1000,
    ease: easings[m.easing]?.gsap ?? 'none',
  };
}

const intensity = (m: ResolvedMotion) => clampParam('intensity', m.intensity) / 100;

/** Révélation : fondu + translation (8 → 48 px selon l'intensité). */
export const revealFrom = (m: ResolvedMotion) => ({ autoAlpha: 0, y: Math.round(8 + 40 * intensity(m)) });

/** Parallaxe : amplitude de ±0 à ±12 % de la hauteur, compensée par un léger zoom (aucun bord visible). */
export function parallaxRange(m: ResolvedMotion) {
  const amp = Math.round(12 * intensity(m) * 10) / 10;
  return { from: { yPercent: amp, scale: 1 + amp / 50 }, to: { yPercent: -amp, scale: 1 + amp / 50 } };
}

/** Une entrée de la timeline (aperçu de l'éditeur, US-205 CA2). */
export type TimelineEntry = { key: string; preset: ResolvedMotion['preset']; start: number; end: number; enabled: boolean };

/** Délai et durée de chaque élément d'une section, en millisecondes. */
export function timelineEntries(motion: SectionMotion, order: string[]): TimelineEntry[] {
  return order.flatMap((key) => {
    const m = motion.elements[key];
    if (!m) return [];
    const start = clampParam('delay', m.delay);
    return [{ key, preset: m.preset, start, end: start + clampParam('duration', m.duration), enabled: m.enabled }];
  });
}

type Options = {
  gsap: GsapLike;
  SplitText?: SplitTextLike;
  /** Site public : chaque élément se joue à son entrée dans l'écran. Éditeur : tout se joue d'un coup. */
  scroll: boolean;
};

const isText = (el: Element) => /^(H[1-6]|P|BLOCKQUOTE|SPAN)$/.test(el.tagName);

/**
 * Anime les éléments `[data-anim]` d'une section selon ses réglages. Un élément désactivé, en preset
 * « Aucune » ou sans réglage reste dans son état final (US-204 CA3). Renvoie la timeline (éditeur) ou `null`.
 * À appeler dans un `gsap.context` / `useGSAP` pour que tout soit nettoyé au démontage.
 */
export function animateSection(root: HTMLElement, motion: SectionMotion, { gsap, SplitText, scroll }: Options) {
  const tl = scroll ? null : gsap.timeline();
  if (!motion.enabled) return tl;

  root.querySelectorAll<HTMLElement>('[data-anim]').forEach((el) => {
    const m = motion.elements[el.dataset.anim ?? ''];
    if (!m?.enabled) return;
    const t = timing(m);
    const trigger = scroll ? { trigger: el, start: 'top 88%', once: true } : undefined;
    const add = (tween: gsap.core.Animation) => tl?.add(tween, t.delay);
    const targets = el.dataset.animStagger !== undefined ? Array.from(el.children) : [el];
    const stagger = targets.length > 1 ? STAGGER_MS / 1000 : 0;

    switch (m.preset) {
      case 'reveal':
        add(gsap.from(targets, { ...revealFrom(m), duration: t.duration, ease: t.ease, stagger, delay: scroll ? t.delay : 0, scrollTrigger: trigger }));
        break;
      case 'mask':
        if (SplitText && isText(el)) {
          // Lignes révélées une à une par masque (US-171 CA1) ; redécoupées au redimensionnement.
          SplitText.create(el, {
            type: 'lines',
            mask: 'lines',
            autoSplit: true,
            onSplit: (self) => {
              const tween = gsap.from(self.lines, {
                yPercent: 105,
                duration: t.duration,
                ease: t.ease,
                stagger: MASK_LINE_STAGGER_MS / 1000,
                delay: scroll ? t.delay : 0,
                scrollTrigger: trigger,
              });
              add(tween);
              return tween;
            },
          });
        } else {
          add(gsap.from(targets, { clipPath: 'inset(100% 0% 0% 0%)', duration: t.duration, ease: t.ease, stagger, delay: scroll ? t.delay : 0, scrollTrigger: trigger }));
        }
        break;
      case 'parallax': {
        const r = parallaxRange(m);
        if (scroll) {
          gsap.fromTo(el, r.from, { ...r.to, ease: 'none', scrollTrigger: { trigger: el.parentElement ?? el, start: 'top bottom', end: 'bottom top', scrub: true } });
        } else add(gsap.fromTo(el, r.from, { ...r.to, duration: t.duration, ease: t.ease }));
        break;
      }
      // `pin` et `scrub` sont des réglages de section (ChapterStory, ScrubVideo) ; `none` ne fait rien.
      default:
        break;
    }
  });
  return tl;
}

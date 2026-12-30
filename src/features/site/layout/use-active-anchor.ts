'use client';
import { useEffect, useState } from 'react';

/**
 * Section en cours (US-031, US-032 CA1) : la dernière ancre dont le haut a franchi le tiers
 * supérieur de l'écran. IntersectionObserver, aucun calcul au scroll.
 */
export function useActiveAnchor(anchors: string[]): string | null {
  const [active, setActive] = useState<string | null>(null);
  const key = anchors.join('|');

  useEffect(() => {
    const ids = key ? key.split('|') : [];
    const elements = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => el !== null);
    if (!elements.length || typeof IntersectionObserver === 'undefined') return;
    const visible = new Map<string, boolean>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) visible.set(e.target.id, e.isIntersecting);
        // Première ancre visible dans l'ordre du document.
        setActive(ids.find((id) => visible.get(id)) ?? null);
      },
      { rootMargin: '-30% 0px -60% 0px' },
    );
    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [key]);

  return active;
}

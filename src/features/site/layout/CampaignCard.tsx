'use client';
import { X } from 'lucide-react';
import Image from 'next/image';
import { useEffect, useState, type CSSProperties } from 'react';
import { cn } from '@/core/utils/cn';
import { siteCopy } from '../copy';
import { useSessionDismissed } from './session-dismiss';

type Props = {
  campaignId: string;
  name: string;
  text: string | null;
  link: string | null;
  /** « 31 janvier 2027 », heure de Douala. */
  endsAtLabel: string;
  imageUrl: string | null;
  badge: string | null;
  colorVar: string;
  onColor: 'foreground' | 'background';
};

/** Fraction de la page parcourue au-delà de laquelle l'encart apparaît (US-044 CA1). */
const SHOW_AT = 0.5;

/**
 * Encart flottant de campagne (US-044) : glisse depuis le bas après 50 % du défilement,
 * présente visuel, badge, nom, date de fin et lien. Fermeture mémorisée pour la session ;
 * apparition instantanée en réduction des mouvements (règle globale).
 */
export function CampaignCard({ campaignId, name, text, link, endsAtLabel, imageUrl, badge, colorVar, onColor }: Props) {
  const [dismissed, dismiss] = useSessionDismissed(`afx-campaign:${campaignId}`);
  const [reached, setReached] = useState(false);

  useEffect(() => {
    if (dismissed || reached) return;
    function onScroll() {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max > 0 && window.scrollY / max >= SHOW_AT) setReached(true);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [dismissed, reached]);

  if (dismissed) return null;

  return (
    <aside
      aria-label={siteCopy.campaign}
      aria-hidden={!reached}
      inert={!reached}
      className={cn(
        'fixed right-4 bottom-4 z-40 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-border bg-surface shadow-cine transition-[translate,opacity] duration-[480ms] ease-cine',
        reached ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-[120%] opacity-0',
      )}
    >
      <div className="relative aspect-[16/9] bg-surface-2">
        {imageUrl && <Image src={imageUrl} alt="" fill sizes="352px" className="object-cover" />}
        {badge && (
          <span
            className={cn(
              'absolute top-3 left-3 rounded-full px-2.5 py-0.5 font-mono text-[11px] tracking-wider uppercase',
              onColor === 'foreground' ? 'text-foreground' : 'text-background',
            )}
            style={{ backgroundColor: `var(${colorVar})` } as CSSProperties}
          >
            {badge}
          </span>
        )}
        <button
          type="button"
          onClick={dismiss}
          aria-label={siteCopy.closeCampaign}
          className="absolute top-2 right-2 flex size-11 items-center justify-center rounded-full bg-background/70 text-foreground"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <div className="flex flex-col gap-2 p-5">
        <p className="display text-display-sm text-foreground">{name}</p>
        {text && <p className="text-sm text-muted-foreground">{text}</p>}
        <p className="font-mono text-[11px] tracking-widest text-subtle-foreground uppercase">{siteCopy.validUntil(endsAtLabel)}</p>
        {link && (
          <a
            href={link}
            className="mt-2 inline-flex h-11 items-center justify-center rounded-full px-5 text-sm font-semibold transition-opacity hover:opacity-90"
            style={{ backgroundColor: `var(${colorVar})` } as CSSProperties}
          >
            <span className={onColor === 'foreground' ? 'text-foreground' : 'text-background'}>{siteCopy.takeOffer}</span>
          </a>
        )}
      </div>
    </aside>
  );
}

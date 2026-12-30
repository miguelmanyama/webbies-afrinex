'use client';
import { ArrowRight, X } from 'lucide-react';
import type { CSSProperties } from 'react';
import { cn } from '@/core/utils/cn';
import { siteCopy } from '../copy';
import { useSessionDismissed } from './session-dismiss';

type Props = {
  campaignId: string;
  text: string;
  link: string | null;
  /** « 31/01 », déjà formaté en heure de Douala. */
  endsAtLabel: string;
  /** Variable CSS du token de palette choisi (R8) — jamais une couleur libre. */
  colorVar: string;
  /** Texte lisible sur cette couleur (contraste AA calculé côté serveur). */
  onColor: 'foreground' | 'background';
};

/**
 * Bandeau de campagne en haut de page (US-043). Rendu uniquement si une campagne « Bandeau » est
 * active (R5) ; sans campagne, rien n'est rendu, aucun espace réservé. La croix le ferme pour la session.
 */
export function CampaignBanner({ campaignId, text, link, endsAtLabel, colorVar, onColor }: Props) {
  const [dismissed, dismiss] = useSessionDismissed(`afx-campaign:${campaignId}`);
  if (dismissed) return null;
  return (
    <aside
      aria-label={siteCopy.campaign}
      className={cn(
        'relative z-50 flex min-h-11 items-center gap-3 px-5 py-2 text-[13.5px] md:px-10',
        onColor === 'foreground' ? 'text-foreground' : 'text-background',
      )}
      style={{ backgroundColor: `var(${colorVar})` } as CSSProperties}
    >
      <span className="hidden font-mono text-[11px] tracking-widest uppercase opacity-80 sm:inline">{siteCopy.until(endsAtLabel)}</span>
      <p className="min-w-0 flex-1 truncate font-semibold sm:text-center">{text}</p>
      {link && (
        <a href={link} className="inline-flex shrink-0 items-center gap-1.5 font-semibold underline underline-offset-4">
          {siteCopy.discover}
          <ArrowRight className="size-3.5" aria-hidden />
        </a>
      )}
      <button
        type="button"
        onClick={dismiss}
        aria-label={siteCopy.closeCampaign}
        className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-full"
      >
        <X className="size-4" aria-hidden />
      </button>
    </aside>
  );
}

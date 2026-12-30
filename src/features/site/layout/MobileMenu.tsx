'use client';
import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { AfxLogo } from '@/components/brand/AfxLogo';
import type { ThemeTokens } from '@/config/theme/default-theme';
import { cn } from '@/core/utils/cn';
import type { NavEntry } from '../anchors';
import { siteCopy } from '../copy';

type Props = {
  open: boolean;
  onClose: () => void;
  entries: NavEntry[];
  active: string | null;
  logo: ThemeTokens['logo'];
  contact: { phone: string; email: string };
  contactAnchor: string | null;
};

const HISTORY_MARK = 'afx-menu';

/**
 * Menu plein écran mobile (US-032). `<dialog>` modal natif : focus piégé et Échap gérés par le navigateur,
 * reste de la page inerte. Défilement de la page bloqué pendant l'ouverture. La touche retour (Android)
 * ferme le menu au lieu de quitter la page (entrée d'historique dédiée). Animation coupée en
 * réduction des mouvements (règle globale de globals.css).
 */
export function MobileMenu({ open, onClose, entries, active, logo, contact, contactAnchor }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const pendingAnchor = useRef<string | null>(null);
  const pushed = useRef(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      document.documentElement.style.overflow = 'hidden';
      history.pushState({ [HISTORY_MARK]: true }, '');
      pushed.current = true;
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    function onPopState() {
      if (!pushed.current) return;
      pushed.current = false;
      finishClose();
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  });

  function finishClose() {
    ref.current?.close();
    document.documentElement.style.overflow = '';
    onClose();
    const anchor = pendingAnchor.current;
    pendingAnchor.current = null;
    if (anchor) {
      document.getElementById(anchor)?.scrollIntoView();
      history.replaceState(history.state, '', `#${anchor}`);
    }
  }

  /** Ferme en consommant l'entrée d'historique (le popstate termine la fermeture). */
  function requestClose(anchor?: string) {
    pendingAnchor.current = anchor ?? null;
    if (pushed.current) history.back();
    else finishClose();
  }

  return (
    <dialog
      ref={ref}
      aria-label={siteCopy.menu}
      onCancel={(e) => {
        e.preventDefault();
        requestClose();
      }}
      className={cn(
        'fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-background p-0 text-foreground backdrop:bg-background',
        'transition-[clip-path,opacity] duration-[560ms] ease-cine [clip-path:inset(0)] open:flex open:flex-col starting:open:[clip-path:inset(0_0_100%_0)]',
      )}
    >
      <div className="flex h-16 shrink-0 items-center justify-between px-5">
        <AfxLogo logo={logo} height={34} alt="Afrinex" />
        <button
          type="button"
          className="flex size-11 items-center justify-center rounded-full"
          aria-label={siteCopy.closeMenu}
          onClick={() => requestClose()}
          autoFocus
        >
          <X className="size-6" aria-hidden />
        </button>
      </div>

      <nav aria-label={siteCopy.mainNav} className="flex-1 overflow-y-auto px-5 pt-6">
        <ol className="flex flex-col">
          {entries.map((e, i) => (
            <li key={e.anchor} className="border-b border-border">
              <a
                href={e.href}
                aria-current={active === e.anchor ? 'location' : undefined}
                onClick={(ev) => {
                  ev.preventDefault();
                  requestClose(e.anchor);
                }}
                className={cn(
                  'display flex min-h-14 items-baseline justify-between py-3 text-display-sm text-muted-foreground',
                  active === e.anchor && 'text-foreground [&>span:first-child]:italic',
                )}
              >
                <span>{e.label}</span>
                <span className="font-mono text-xs not-italic text-subtle-foreground">{String(i + 1).padStart(2, '0')}</span>
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="flex shrink-0 flex-col gap-3 px-5 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {contact.phone && (
          <a href={`tel:${contact.phone.replace(/\s+/g, '')}`} className="text-sm text-muted-foreground">
            {contact.phone}
          </a>
        )}
        {contact.email && (
          <a href={`mailto:${contact.email}`} className="text-sm text-muted-foreground">
            {contact.email}
          </a>
        )}
        {contactAnchor && (
          <a
            href={`#${contactAnchor}`}
            onClick={(ev) => {
              ev.preventDefault();
              requestClose(contactAnchor);
            }}
            className="mt-2 flex h-12 items-center justify-center rounded-full bg-primary text-[15px] font-semibold text-primary-foreground"
          >
            {siteCopy.contactCta}
          </a>
        )}
      </div>
    </dialog>
  );
}

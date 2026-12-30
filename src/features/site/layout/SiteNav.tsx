'use client';
import { Menu } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AfxLogo } from '@/components/brand/AfxLogo';
import { AnimatedIcon } from '../motion/AnimatedIcon';
import type { ThemeTokens } from '@/config/theme/default-theme';
import { cn } from '@/core/utils/cn';
import type { NavEntry } from '../anchors';
import { siteCopy } from '../copy';
import { MobileMenu } from './MobileMenu';
import { useActiveAnchor } from './use-active-anchor';

type Props = {
  entries: NavEntry[];
  logo: ThemeTokens['logo'];
  contact: { phone: string; email: string };
  /** Ancre de la section Contact si elle est visible (sinon le bouton est masqué). */
  contactAnchor: string | null;
};

/**
 * Menu fixe (US-031) : logo, liens vers les sections visibles dans l'ordre du CMS, bouton « Nous contacter ».
 * Sous 900 px, une icône ouvre le menu plein écran (US-032). Ordre de tabulation = ordre visuel.
 */
export function SiteNav({ entries, logo, contact, contactAnchor }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const anchors = [...entries.map((e) => e.anchor), ...(contactAnchor ? [contactAnchor] : [])];
  const active = useActiveAnchor(anchors);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <header
        className={cn(
          'sticky top-0 z-40 -mb-16 flex h-16 items-center gap-6 px-5 transition-colors duration-(--duration-base) md:px-10',
          scrolled && 'border-b border-border bg-background/90 backdrop-blur',
        )}
      >
        <a href="#accueil" className="shrink-0" aria-label={`${siteCopy.home} — Afrinex`}>
          {/* US-193 CA4 : logo animé joué une fois, statique en réduction des mouvements. */}
          <AnimatedIcon lottieSrc={logo.animated}>
            <AfxLogo logo={logo} height={34} alt="" priority />
          </AnimatedIcon>
        </a>

        <nav aria-label={siteCopy.mainNav} className="ml-auto hidden min-[900px]:block">
          <ul className="flex items-center gap-7">
            {entries.map((e) => (
              <li key={e.anchor}>
                <a
                  href={e.href}
                  aria-current={active === e.anchor ? 'location' : undefined}
                  className={cn(
                    'relative py-2 text-[13.5px] text-muted-foreground transition-colors hover:text-foreground',
                    active === e.anchor && 'text-foreground after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:bg-primary',
                  )}
                >
                  {e.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {contactAnchor && (
          <a
            href={`#${contactAnchor}`}
            className="hidden h-10 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover min-[900px]:inline-flex"
          >
            {siteCopy.contactCta}
          </a>
        )}

        <button
          type="button"
          className="ml-auto flex size-11 items-center justify-center rounded-full text-foreground min-[900px]:hidden"
          aria-label={siteCopy.openMenu}
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(true)}
        >
          <Menu className="size-6" aria-hidden />
        </button>
      </header>

      <MobileMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        entries={[...entries, ...(contactAnchor ? [{ href: `#${contactAnchor}`, label: 'Contact', anchor: contactAnchor }] : [])]}
        active={active}
        logo={logo}
        contact={contact}
        contactAnchor={contactAnchor}
      />
    </>
  );
}

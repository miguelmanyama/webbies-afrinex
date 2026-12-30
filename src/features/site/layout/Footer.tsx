import { AfxLogo } from '@/components/brand/AfxLogo';
import { site } from '@/config/site';
import type { ThemeTokens } from '@/config/theme/default-theme';
import type { NavEntry } from '../anchors';
import { siteCopy } from '../copy';
import type { SiteSettings } from '../queries';

type Props = { entries: NavEntry[]; logo: ThemeTokens['logo']; settings: SiteSettings };

/** Pied de page : logo, rappel du menu et coordonnées (SiteSettings). */
export function Footer({ entries, logo, settings }: Props) {
  return (
    <footer className="border-t border-border px-5 pt-14 pb-10 md:px-10">
      <div className="mx-auto flex max-w-7xl flex-col gap-10 md:flex-row md:justify-between">
        <div className="flex flex-col gap-4">
          <AfxLogo logo={logo} height={36} />
          <p className="max-w-xs text-sm text-muted-foreground">{site.defaultDescription}</p>
        </div>
        <nav aria-label="Pied de page">
          <ul className="grid grid-cols-2 gap-x-10 gap-y-3 text-sm">
            {entries.map((e) => (
              <li key={e.anchor}>
                <a href={e.href} className="text-muted-foreground transition-colors hover:text-foreground">
                  {e.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <address className="flex flex-col gap-2 text-sm not-italic text-muted-foreground">
          {settings.contactEmail && (
            <a href={`mailto:${settings.contactEmail}`} className="hover:text-foreground">
              {settings.contactEmail}
            </a>
          )}
          {settings.phone && (
            <a href={`tel:${settings.phone.replace(/\s+/g, '')}`} className="hover:text-foreground">
              {settings.phone}
            </a>
          )}
          {settings.address && <span>{settings.address}</span>}
        </address>
      </div>
      <div className="mx-auto mt-12 flex max-w-7xl flex-col gap-2 border-t border-border pt-6 font-mono text-[11px] tracking-widest text-subtle-foreground uppercase sm:flex-row sm:justify-between">
        <span>{site.domain}</span>
        <span>{siteCopy.footerRights}</span>
      </div>
    </footer>
  );
}

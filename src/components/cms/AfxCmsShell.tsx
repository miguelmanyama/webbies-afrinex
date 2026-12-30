import { ExternalLink } from 'lucide-react';
import type { ReactNode } from 'react';
import { AfxLogo } from '@/components/brand/AfxLogo';
import { can, roleLabels, type Role } from '@/config/permissions';
import { cmsNav } from '@/config/routes';
import type { ThemeTokens } from '@/config/theme/default-theme';
import { Toaster } from '@/components/ui/sonner';
import { initials } from '@/core/utils/initials';
import { AfxCmsCrumbs, AfxCmsMobileNav, AfxCmsSidebar, type ShellNavGroup } from './AfxCmsNav';
import { cmsCopy } from './copy';

type Props = {
  user: { name: string; email: string; role: Role };
  /** Demandes au statut « Nouveau » (compteur de l'entrée « Demandes »). */
  newRequests?: number;
  logo?: ThemeTokens['logo'];
  /** Bouton de déconnexion (Server Action, US-013). */
  signOut: ReactNode;
  children: ReactNode;
};

/** Construit la navigation du rôle : toutes les entrées restent visibles, celles hors rôle sont verrouillées (US-025 CA1). */
export function buildShellNav(role: Role, newRequests = 0): ShellNavGroup[] {
  return cmsNav.map((group) => ({
    label: group.label,
    items: group.items.map((item) => {
      const allowed = can(role, item.domain);
      return {
        label: item.label,
        href: item.href,
        icon: item.icon,
        allowed,
        badge: allowed && item.badge === 'requests' && newRequests > 0 ? newRequests : undefined,
      };
    }),
  }));
}

function Avatar({ name }: { name: string }) {
  return (
    <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-3 font-mono text-[11px] text-foreground">
      {initials(name)}
    </span>
  );
}

/** Coque du CMS (wireframes 03–06) : barre latérale par rôle, barre supérieure, zone de contenu. */
export function AfxCmsShell({ user, newRequests = 0, logo, signOut, children }: Props) {
  const groups = buildShellNav(user.role, newRequests);
  const header = (
    <>
      <AfxLogo logo={logo} kind="mark" height={22} />
      <span className="ml-auto rounded-sm border border-border-strong px-1.5 font-mono text-[10px] tracking-widest text-muted-foreground">
        {cmsCopy.cms}
      </span>
    </>
  );
  const footer = (
    <div className="flex items-center gap-3">
      <Avatar name={user.name} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-foreground">{user.name}</p>
        <p className="truncate text-xs text-muted-foreground">{roleLabels[user.role]}</p>
      </div>
      {signOut}
    </div>
  );

  return (
    <div className="flex min-h-dvh flex-1">
      <AfxCmsSidebar groups={groups} header={header} footer={footer} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-background/95 px-4 backdrop-blur sm:px-6">
          <AfxCmsMobileNav groups={groups} header={header} footer={footer} />
          <AfxCmsCrumbs groups={groups} />
          <div className="ml-auto flex items-center gap-3">
            <a
              href="/"
              target="_blank"
              rel="noopener"
              className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
            >
              {cmsCopy.viewSite}
              <ExternalLink className="size-3.5" aria-hidden />
            </a>
            <span title={`${user.name} · ${user.email}`}>
              <Avatar name={user.name} />
            </span>
          </div>
        </header>
        <main id="contenu" className="flex-1 px-4 py-8 sm:px-8">
          {children}
        </main>
      </div>
      <Toaster />
    </div>
  );
}

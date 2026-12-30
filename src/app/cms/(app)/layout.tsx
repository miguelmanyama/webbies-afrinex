import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AfxCmsShell } from '@/components/cms/AfxCmsShell';
import { can } from '@/config/permissions';
import { site } from '@/config/site';
import { SignOutButton } from '@/features/auth/components/SignOutButton';
import { countNewRequests } from '@/features/contact/queries';
import { getSiteTheme } from '@/features/site/queries';
import { requirePageSession } from '@/server/auth/guards';

export const metadata: Metadata = {
  title: { default: 'CMS', template: `%s · CMS ${site.name}` },
  robots: { index: false, follow: false },
};

/**
 * Garde de session (R1, US-016) lue derrière <Suspense> (Cache Components) : la coque et le contenu
 * protégé ne sont rendus qu'une fois la session validée. Chaque page appelle en plus
 * `assertCanOrRedirect(domain)` pour son propre domaine (US-025).
 */
async function CmsGate({ children }: { children: React.ReactNode }) {
  const { user } = await requirePageSession();
  const [newRequests, theme] = await Promise.all([
    can(user.role, 'requests') ? countNewRequests() : Promise.resolve(0),
    getSiteTheme(),
  ]);
  return (
    <AfxCmsShell user={user} newRequests={newRequests} logo={theme.tokens.logo} signOut={<SignOutButton />}>
      {children}
    </AfxCmsShell>
  );
}

function ShellFallback() {
  return (
    <div className="flex min-h-dvh flex-1" aria-busy="true" aria-label="Chargement">
      <div className="hidden w-60 shrink-0 border-r border-border bg-surface lg:block" />
      <div className="flex-1">
        <div className="h-16 border-b border-border" />
      </div>
    </div>
  );
}

export default function CmsAppLayout({ children }: LayoutProps<'/cms'>) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <CmsGate>{children}</CmsGate>
    </Suspense>
  );
}

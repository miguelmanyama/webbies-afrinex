import type { Metadata } from 'next';
import Link from 'next/link';
import { AfxLogo } from '@/components/brand/AfxLogo';
import { RichTitle } from '@/features/site/components/RichTitle';
import { siteCopy } from '@/features/site/copy';
import { getSiteTheme } from '@/features/site/queries';

export const metadata: Metadata = { title: 'Page introuvable', robots: { index: false } };

/**
 * Page 404 (US-035) : code HTTP 404, couleurs, polices et logo du thème actif (variables injectées
 * par le layout racine). Même composition que l'ouverture du récit, plan plus large ; aucun dégradé.
 */
export default async function NotFound() {
  const { tokens } = await getSiteTheme();
  return (
    <div className="grain relative isolate flex min-h-dvh flex-1 flex-col overflow-hidden">
      <div aria-hidden className="absolute inset-0 -z-10">
        <div className="absolute top-[78%] left-[72%] size-[80vmax] -translate-1/2 rounded-full border border-border" />
        <div className="absolute top-[78%] left-[72%] size-[56vmax] -translate-1/2 rounded-full border border-border" />
        <div className="absolute top-[78%] left-[72%] size-[22vmax] -translate-1/2 rounded-full bg-primary/80" />
      </div>

      <header className="flex h-16 items-center justify-between px-5 md:px-10">
        <Link href="/" aria-label={`${siteCopy.home} — Afrinex`}>
          <AfxLogo logo={tokens.logo} height={34} alt="" />
        </Link>
        <Link
          href="/#contact"
          className="inline-flex h-10 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
        >
          {siteCopy.contactCta}
        </Link>
      </header>

      <main id="contenu" className="mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-5 py-20 md:px-10">
        <p className="eyebrow mb-6 text-accent-text">{siteCopy.notFoundEyebrow}</p>
        <RichTitle as="h1" text={siteCopy.notFoundTitle} className="max-w-4xl text-display-lg text-foreground md:text-display-xl" />
        <p className="mt-6 max-w-xl text-lg text-muted-foreground">{siteCopy.notFoundText}</p>
        <div className="mt-10 flex flex-wrap items-center gap-4">
          <Link
            href="/"
            className="inline-flex h-12 items-center rounded-full bg-primary px-6 text-[15px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            {siteCopy.backHome}
          </Link>
          <Link href="/#produits" className="border-b border-border-strong pb-0.5 text-[15px] font-semibold text-foreground hover:border-accent-text">
            {siteCopy.seeProducts}
          </Link>
        </div>
      </main>
    </div>
  );
}

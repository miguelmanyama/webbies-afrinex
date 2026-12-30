import type { Metadata } from 'next';
import { site as siteConfig } from '@/config/site';
import { getPublishedSite, getSiteSettings } from '@/features/site/queries';
import { SectionRenderer } from '@/features/site/section-renderer';
import { Hero } from '@/features/site/sections/Hero';

/** US-034 : titre, description et Open Graph depuis les réglages du site (l'image vient de opengraph-image.tsx). */
export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getSiteSettings();
  return {
    title: { absolute: seo.title },
    description: seo.description,
    alternates: { canonical: '/' },
    openGraph: { type: 'website', url: '/', siteName: siteConfig.name, locale: siteConfig.locale, title: seo.title, description: seo.description },
    twitter: { card: 'summary_large_image', title: seo.title, description: seo.description },
  };
}

/** Page d'accueil narrative : sections visibles et publiées, dans l'ordre du constructeur (US-045). */
export default async function HomePage() {
  const site = await getPublishedSite();
  if (!site.sections.length) {
    // Aucune section publiée (base vide ou indisponible en développement) : ouverture par défaut.
    return (
      <Hero
        id="accueil"
        media={{}}
        chapterCount={0}
        data={{
          eyebrow: '',
          title: siteConfig.defaultTitle.replace(/^Afrinex — /, ''),
          subtitle: siteConfig.defaultDescription,
          ctaPrimary: { label: 'Nous contacter', href: `mailto:${site.settings.contactEmail}` },
          ctaSecondary: null,
          posterMediaId: null,
          videoMediaId: null,
          filmLabel: '',
        }}
      />
    );
  }
  return <SectionRenderer site={site} />;
}

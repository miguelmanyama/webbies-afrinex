import { paletteCssVar } from '@/config/theme/default-theme';
import { formatDayMonth, formatLongDate } from '@/core/utils/dates';
import { buildNav } from '@/features/site/anchors';
import { siteCopy } from '@/features/site/copy';
import { CampaignBanner } from '@/features/site/layout/CampaignBanner';
import { CampaignCard } from '@/features/site/layout/CampaignCard';
import { Footer } from '@/features/site/layout/Footer';
import { SiteNav } from '@/features/site/layout/SiteNav';
import { ThemePreviewBridge } from '@/features/site/layout/ThemePreviewBridge';
import { SmoothScroll } from '@/features/site/motion/SmoothScroll';
import { PreviewBar } from '@/features/preview/components/PreviewBar';
import { getPublishedSite } from '@/features/site/queries';
import { readableOn } from '@/features/site/theme-style';

/**
 * Coque du site public : bandeau ou encart de campagne (une seule campagne, un seul format — US-044 CA4),
 * menu fixe (US-031/032), contenu, pied de page. Données issues de `getPublishedSite` (cache `site`).
 */
export default async function SiteLayout({ children }: LayoutProps<'/'>) {
  const site = await getPublishedSite();
  const { tokens } = site.theme;
  const nav = buildNav(site.sections);
  const hasContact = site.sections.some((s) => s.kind === 'CONTACT');
  const c = site.campaign;
  const colorVar = c ? paletteCssVar[c.accentToken] : '';
  const onColor = c ? readableOn(tokens, c.accentToken) : 'foreground';

  return (
    // US-170 : défilement fluide (natif en réduction des mouvements) ; qualité adaptative (US-183).
    <SmoothScroll>
      <div className="site-root grain relative flex min-h-dvh flex-col overflow-x-clip">
        <a
          href="#contenu"
          className="sr-only z-[60] rounded-full bg-bone px-4 py-2 text-sm font-semibold text-inverse-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          {siteCopy.skipToContent}
        </a>

        {site.preview && <PreviewBar />}
        {site.preview && <ThemePreviewBridge />}

        {c?.format === 'BANNER' && c.text && (
          <CampaignBanner campaignId={c.id} text={c.text} link={c.link} endsAtLabel={formatDayMonth(c.endsAt)} colorVar={colorVar} onColor={onColor} />
        )}

        <SiteNav
          entries={nav}
          logo={tokens.logo}
          contact={{
            phone: site.settings.phone,
            email: site.settings.contactEmail,
          }}
          contactAnchor={hasContact ? 'contact' : null}
        />

        <main id="contenu" className="flex-1">
          {children}
        </main>

        <Footer entries={nav} logo={tokens.logo} settings={site.settings} />

        {c?.format === 'FLOATING' && (
          <CampaignCard
            campaignId={c.id}
            name={c.name}
            text={c.text}
            link={c.link}
            endsAtLabel={formatLongDate(c.endsAt)}
            imageUrl={c.mediaId ? (site.media[c.mediaId]?.posterUrl ?? site.media[c.mediaId]?.url ?? null) : null}
            badge={c.badge === 'PROMO' ? siteCopy.promo : c.badge === 'NEW' ? siteCopy.new : null}
            colorVar={colorVar}
            onColor={onColor}
          />
        )}
      </div>
    </SmoothScroll>
  );
}

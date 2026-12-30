import { ImageIcon } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AfxEmptyState } from '@/components/cms/AfxEmptyState';
import { AfxPageHeader } from '@/components/cms/AfxPageHeader';
import { Button } from '@/components/ui/button';
import { cmsRoutes } from '@/config/routes';
import { MediaDetailSheet } from '@/features/media/components/MediaDetailSheet';
import { MediaFilters } from '@/features/media/components/MediaFilters';
import { MediaGrid } from '@/features/media/components/MediaGrid';
import { MediaUploadDialog } from '@/features/media/components/MediaUploadDialog';
import { mediaCopy } from '@/features/media/copy';
import { getMediaDetail, listMedia } from '@/features/media/queries';
import { mediaHref } from '@/features/media/rules';
import { mediaFiltersSchema } from '@/features/media/schema';
import { assertCanOrRedirect } from '@/server/auth/guards';

export const metadata: Metadata = { title: 'Médiathèque' };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Page CMS #11 — Médiathèque (US-120 → US-127) : filtres et détail conservés dans l'URL. */
export default async function MediaPage({ searchParams }: PageProps<'/cms/mediatheque'>) {
  await assertCanOrRedirect('media');
  const sp = await searchParams;
  const filters = mediaFiltersSchema.parse({ type: first(sp.type), q: first(sp.q), page: first(sp.page), media: first(sp.media) });
  const [page, detail] = await Promise.all([listMedia(filters), filters.media ? getMediaDetail(filters.media) : null]);
  const current = { ...filters, page: page.page };
  const empty = page.counts.ALL === 0 && !filters.q;

  return (
    <div className="flex flex-col">
      <AfxPageHeader eyebrow="Contenus" title={mediaCopy.title} description={mediaCopy.description} actions={<MediaUploadDialog />} />

      {empty ? (
        <AfxEmptyState icon={ImageIcon} title={mediaCopy.emptyTitle} description={mediaCopy.emptyIntro} action={<MediaUploadDialog />} />
      ) : (
        <>
          <MediaFilters filters={current} counts={page.counts} rawQuery={first(sp.q) ?? ''} />
          {page.items.length ? (
            <MediaGrid items={page.items} filters={current} />
          ) : (
            <p className="py-16 text-center text-sm text-muted-foreground">{mediaCopy.noMatch}</p>
          )}
          {page.pageCount > 1 && (
            <nav aria-label="Pagination" className="mt-6 flex items-center justify-end gap-3 text-xs text-muted-foreground">
              <span>{mediaCopy.page(page.page, page.pageCount)}</span>
              {page.page > 1 ? (
                <Button asChild variant="outline" size="xs">
                  <Link href={mediaHref(cmsRoutes.media, current, { page: page.page - 1, media: null })}>{mediaCopy.previous}</Link>
                </Button>
              ) : null}
              {page.page < page.pageCount ? (
                <Button asChild variant="outline" size="xs">
                  <Link href={mediaHref(cmsRoutes.media, current, { page: page.page + 1, media: null })}>{mediaCopy.next}</Link>
                </Button>
              ) : null}
            </nav>
          )}
        </>
      )}

      {detail && <MediaDetailSheet key={detail.id} media={detail} closeHref={mediaHref(cmsRoutes.media, current, { media: null })} />}
    </div>
  );
}

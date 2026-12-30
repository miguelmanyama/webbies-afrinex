import { Eye } from 'lucide-react';
import type { Metadata } from 'next';
import { draftMode } from 'next/headers';
import { AfxEmptyState } from '@/components/cms/AfxEmptyState';
import { AfxPageHeader } from '@/components/cms/AfxPageHeader';
import { Button } from '@/components/ui/button';
import { apiRoutes } from '@/config/routes';
import { PreviewWorkspace } from '@/features/preview/components/PreviewWorkspace';
import { previewCopy } from '@/features/preview/copy';
import { listPendingChanges } from '@/features/preview/pending';
import { requirePageSession } from '@/server/auth/guards';

export const metadata: Metadata = { title: 'Prévisualisation' };

/**
 * Page CMS #17 — Prévisualisation (US-130 → US-134) : le site avec les brouillons et les modifications
 * en attente. Ouverte à tous les rôles ; la liste ne montre que les domaines du rôle (US-133 CA5).
 */
export default async function PreviewPage() {
  const { user } = await requirePageSession();
  const { isEnabled } = await draftMode();
  const changes = await listPendingChanges(user.role);

  return (
    <div className="flex flex-col">
      <AfxPageHeader eyebrow="Publication" title={previewCopy.title} description={previewCopy.description} />
      {isEnabled ? (
        <PreviewWorkspace changes={changes} />
      ) : (
        <AfxEmptyState
          icon={Eye}
          title={previewCopy.enable}
          description={previewCopy.enableIntro}
          action={
            <Button asChild>
              {/* Route Handler : session vérifiée, Draft Mode activé, retour sur cette page. */}
              <a href={`${apiRoutes.previewEnable}&to=cms`}>{previewCopy.enable}</a>
            </Button>
          }
        />
      )}
    </div>
  );
}

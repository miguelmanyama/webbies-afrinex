import { revalidateTag } from 'next/cache';
import { type NextRequest, NextResponse } from 'next/server';
import { cacheTags } from '@/config/routes';
import { env } from '@/core/env';
import { CRON_SECRET_HEADER, isValidCronSecret } from '@/server/cron-auth';
import { runScheduler } from '@/server/publishing/scheduler';

/**
 * Tick planifié (US-240, US-241, US-243 CA2) — appelé toutes les 5 min par EventBridge :
 * `POST /api/cron/tick` avec l'en-tête `x-cron-secret`.
 * 1. Secret comparé à temps constant ; sinon 401, sans aucune écriture.
 * 2. `runScheduler()` : publications et retraits échus, thème programmé, chaque élément dans sa propre
 *    transaction (un échec n'arrête pas les autres), version + journal « Système », idempotent.
 * 3. Si quelque chose a changé (dont un début / une fin de campagne), le cache du site est invalidé
 *    dans le même tick. `updateTag` n'existe que dans les Server Actions : ici `revalidateTag` avec
 *    `expire: 0` (doc Next) — le visiteur suivant reçoit directement la nouvelle version, jamais l'ancienne.
 */
export async function POST(request: NextRequest) {
  if (!isValidCronSecret(request.headers.get(CRON_SECRET_HEADER), env.CRON_SECRET)) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  }

  const report = await runScheduler();
  if (report.changed) revalidateTag(cacheTags.site, { expire: 0 });

  return NextResponse.json(
    {
      changed: report.changed,
      published: report.published.length,
      unpublished: report.unpublished.length,
      themes: report.themes.length,
      campaignsChanged: report.campaignsChanged,
      errors: report.errors.length,
    },
    // Un tick partiellement en échec reste un 200 : les erreurs sont journalisées (US-240 CA4) et le prochain tick réessaie.
    { status: 200, headers: { 'Cache-Control': 'no-store' } },
  );
}

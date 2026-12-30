import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { can } from '@/config/permissions';
import { cmsRoutes } from '@/config/routes';
import { LatestRequests } from '@/features/dashboard/components/LatestRequests';
import { PerfAlert } from '@/features/dashboard/components/PerfAlert';
import { StatTiles } from '@/features/dashboard/components/StatTiles';
import { Upcoming } from '@/features/dashboard/components/Upcoming';
import { dashboardCopy } from '@/features/dashboard/copy';
import { getDashboard } from '@/features/dashboard/queries';
import { longDay } from '@/features/dashboard/rules';
import { assertCanOrRedirect } from '@/server/auth/guards';

export const metadata: Metadata = { title: 'Tableau de bord' };

/** Page CMS #3 — Tableau de bord (US-070 → US-073) : valeurs lues au chargement, tuiles filtrées par rôle. */
export default async function DashboardPage() {
  const { user } = await assertCanOrRedirect('dashboard');
  const now = new Date();
  const data = await getDashboard(user.role, now);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow mb-2">{longDay(now)}</p>
          <h1 className="display text-display-sm text-foreground sm:text-4xl">{dashboardCopy.hello(user.name.split(' ')[0])}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {can(user.role, 'campaigns') && (
            <Button asChild size="sm" variant="outline">
              <Link href={`${cmsRoutes.campaigns}?campagne=nouvelle`}>{dashboardCopy.newCampaign}</Link>
            </Button>
          )}
          {can(user.role, 'content') && (
            <Button asChild size="sm">
              <Link href={`${cmsRoutes.projects}?projet=nouveau`}>{dashboardCopy.newProject}</Link>
            </Button>
          )}
        </div>
      </header>

      {data.perf && <PerfAlert alert={data.perf} />}
      <StatTiles data={data} role={user.role} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {data.latest && <LatestRequests items={data.latest} now={now} />}
        <Upcoming events={data.upcoming} drafts={data.drafts} role={user.role} />
      </div>
    </div>
  );
}

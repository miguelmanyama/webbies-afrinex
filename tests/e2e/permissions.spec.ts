import { expect, test } from '@playwright/test';
import { can, domains, type Domain } from '../../src/config/permissions';
import { accounts, roles, storageOf } from './fixtures';

/**
 * Chaque rôle × chaque écran du CMS (US-025, R3) : l'écran s'ouvre si la matrice l'autorise,
 * sinon redirection vers « Accès refusé ». Les actions serveur appliquent la même matrice (`assertCan`).
 */
const routeOf: Record<Domain, string> = {
  dashboard: '/cms',
  content: '/cms/sections',
  media: '/cms/mediatheque',
  calendar: '/cms/calendrier',
  campaigns: '/cms/promotions',
  requests: '/cms/demandes',
  theme: '/cms/theme',
  animations: '/cms/animations',
  scenes: '/cms/scenes',
  builder: '/cms/constructeur',
  users: '/cms/utilisateurs',
  history: '/cms/historique',
};

test.describe('sans session', () => {
  test('le CMS redirige vers la connexion (US-016)', async ({ page }) => {
    await page.goto('/cms/theme');
    await expect(page).toHaveURL(/\/cms\/connexion\?next=/);
  });

  test('le tick planifié refuse un appel sans secret (US-240)', async ({ request }) => {
    expect((await request.post('/api/cron/tick')).status()).toBe(401);
  });
});

for (const role of roles) {
  test.describe(`rôle ${role}`, () => {
    test.use({ storageState: storageOf(role) });
    for (const domain of domains) {
      const allowed = can(accounts[role].role, domain);
      test(`${allowed ? 'ouvre' : 'refuse'} ${routeOf[domain]}`, async ({ page }) => {
        await page.goto(routeOf[domain]);
        if (allowed) await expect(page).not.toHaveURL(/acces-refuse|connexion/);
        else await expect(page).toHaveURL(/\/cms\/acces-refuse/);
      });
    }
  });
}

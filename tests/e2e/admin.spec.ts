import { expect, test } from '@playwright/test';

/** Parcours administrateur (2FA active) : utilisateurs (US-020 → US-026), historique et journal (US-230 → US-233). */
test.describe('administrateur', () => {
  test('accède à tous les domaines', async ({ page }) => {
    await page.goto('/cms');
    const nav = page.getByRole('navigation').first();
    for (const label of ['Sections et chapitres', 'Thème', 'Constructeur', 'Utilisateurs et rôles', 'Historique et journal']) {
      await expect(nav.getByRole('link', { name: label })).toBeVisible();
    }
  });

  test('historique : versions et journal en lecture seule', async ({ page }) => {
    await page.goto('/cms/historique');
    await expect(page.getByRole('heading', { name: 'Historique et journal' })).toBeVisible();
    await page.getByRole('navigation', { name: 'Vue de l’historique' }).getByRole('link', { name: 'Journal d’activité' }).click();
    await expect(page.getByRole('table')).toBeVisible();
    await expect(page.getByRole('button', { name: /Supprimer/ })).toHaveCount(0);
  });

  test('utilisateurs : la liste des comptes est visible', async ({ page }) => {
    await page.goto('/cms/utilisateurs');
    await expect(page.getByText('editor@e2e.afrinex.test')).toBeVisible();
  });
});

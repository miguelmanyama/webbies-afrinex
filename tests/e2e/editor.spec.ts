import { expect, test } from '@playwright/test';

/** Parcours éditeur (US-080 → US-134) : contenus seulement, jamais le design ni l'administration. */
test.describe('éditeur', () => {
  test('la navigation ne propose que les domaines de l’éditeur', async ({ page }) => {
    await page.goto('/cms');
    const nav = page.getByRole('navigation').first();
    await expect(nav.getByRole('link', { name: 'Sections et chapitres' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Thème' })).toHaveCount(0);
    await expect(nav.getByRole('link', { name: 'Utilisateurs et rôles' })).toHaveCount(0);
  });

  test('ouvre une section et voit la barre de publication', async ({ page }) => {
    await page.goto('/cms/sections');
    await page.getByRole('navigation', { name: 'Blocs de la page d’accueil' }).getByRole('link').first().click();
    await expect(page).toHaveURL(/\/cms\/sections\/.+/);
    await expect(page.getByRole('button', { name: /Publier/ })).toBeVisible();
  });

  test('la prévisualisation liste les modifications en attente', async ({ page }) => {
    await page.goto('/cms/previsualisation');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});

import { expect, test } from '@playwright/test';

/** Parcours designer : thème (US-190), animations (US-200 → US-205), scènes (US-210 → US-215), constructeur (US-220 → US-223). */
test.describe('designer', () => {
  test('thème : un code couleur invalide est signalé (US-190 CA2)', async ({ page }) => {
    await page.goto('/cms/theme');
    const hex = page.getByLabel('Code hexadécimal de « Primaire »');
    await hex.fill('#12');
    await hex.blur();
    await expect(page.getByText('Code couleur invalide')).toBeVisible();
  });

  test('animations : épinglage réservé aux sections, saisie ramenée à la borne (US-201, US-202)', async ({ page }) => {
    await page.goto('/cms/animations');
    await page.getByRole('navigation', { name: 'Sections du site' }).getByRole('button', { name: /Titre/ }).first().click();
    await expect(page.getByRole('radio', { name: /Épinglage/ })).toBeDisabled();
    const duration = page.getByLabel('Durée', { exact: true }).and(page.locator('input'));
    await duration.fill('5000');
    await duration.press('Enter');
    await expect(duration).toHaveValue('1500');
    await expect(page.getByRole('button', { name: 'Rejouer' })).toBeVisible();
  });

  test('scènes : le rendu de secours est exigé (US-214)', async ({ page }) => {
    await page.goto('/cms/scenes');
    await expect(page.getByText('Rendu de secours').first()).toBeVisible();
  });

  test('constructeur : Hero et Contact fixes, galerie de modèles fermée (US-220, US-222)', async ({ page }) => {
    await page.goto('/cms/constructeur');
    await expect(page.getByLabel('Le Hero et le Contact restent toujours visibles').first()).toBeVisible();
    await page.getByRole('button', { name: 'Ajouter une section' }).click();
    const dialog = page.getByRole('dialog', { name: 'Choisir un modèle' });
    await expect(dialog.getByRole('button')).toHaveCount(8); // 7 modèles + fermer
    await expect(dialog.getByText('Hero')).toHaveCount(0);
  });
});

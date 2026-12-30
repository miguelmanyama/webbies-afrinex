import { expect, test } from '@playwright/test';

/** Parcours visiteur du site public (US-030 → US-065). */
test.describe('visiteur', () => {
  test('la page d’accueil se charge avec un titre, la navigation et le contact', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Afrinex/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Aller au contenu' })).toBeAttached();
    await expect(page.locator('#contact')).toBeAttached();
  });

  test('aucun brouillon n’est visible sans session (R4)', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Remplacez ce paragraphe par le récit du chapitre.')).toHaveCount(0);
  });

  test('le formulaire de contact signale les champs obligatoires (US-061)', async ({ page }) => {
    await page.goto('/#contact');
    const form = page.locator('#contact form');
    await form.getByRole('button', { name: 'Envoyer' }).click();
    await expect(form.getByText('Ce champ est obligatoire').first()).toBeVisible();
    await form.getByLabel('Email').fill('nom@');
    await form.getByRole('button', { name: 'Envoyer' }).click();
    await expect(form.getByText('Adresse email incomplète (ex. nom@domaine.cm)')).toBeVisible();
  });

  test('une ancre du menu fait défiler jusqu’à sa section (US-170)', async ({ page }) => {
    await page.goto('/');
    await page.locator('a[href="#contact"]').first().click();
    await expect(page.locator('#contact')).toBeInViewport({ ratio: 0.1 });
  });

  test('la sonde de santé répond sans cache', async ({ request }) => {
    const res = await request.get('/api/health');
    expect(res.status()).toBe(200);
    expect(res.headers()['cache-control']).toContain('no-store');
    expect(await res.json()).toMatchObject({ status: 'ok', database: 'ok' });
  });

  test('les en-têtes de sécurité sont présents', async ({ request }) => {
    const res = await request.get('/');
    const csp = res.headers()['content-security-policy'] ?? '';
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors");
  });
});

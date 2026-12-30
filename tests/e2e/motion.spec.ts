import { expect, test } from '@playwright/test';

/**
 * Qualité adaptative et réduction des mouvements (US-170 → US-184, R11, R12) :
 * version simplifiée complète, jamais de texte masqué, rendu de secours sans WebGL.
 */
test.describe('réduction des mouvements', () => {
  test.use({ reducedMotion: 'reduce' });

  test('chapitres empilés, aucun épinglage, tout le texte visible (US-177)', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-reduced-motion', 'true');
    await expect(page.locator('html')).toHaveAttribute('data-quality', 'low');
    // Aucun élément animé ne reste invisible : tous les titres de chapitres sont lisibles.
    const titles = page.locator('[data-anim="title"]');
    const n = await titles.count();
    for (let i = 0; i < n; i++) await expect(titles.nth(i)).toBeVisible();
    await expect(page.locator('[aria-label="Chapitres du récit"]')).toHaveCount(0);
  });

  test('aucune vidéo ne démarre seule', async ({ page }) => {
    await page.goto('/');
    const playing = await page.locator('video').evaluateAll((vs) => vs.filter((v) => !(v as HTMLVideoElement).paused).length);
    expect(playing).toBe(0);
  });
});

test.describe('sans WebGL', () => {
  test.beforeEach(async ({ context }) => {
    await context.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
        if (/webgl/i.test(type)) return null;
        return (original as (...a: unknown[]) => unknown).call(this, type, ...args);
      } as typeof HTMLCanvasElement.prototype.getContext;
    });
  });

  test('qualité moyenne au plus et aucun canevas 3D (US-182)', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).not.toHaveAttribute('data-quality', 'high');
    await page.mouse.wheel(0, 2500);
    await expect(page.locator('canvas')).toHaveCount(0);
  });
});

test.describe('réseau 3G', () => {
  test('économie de données → version simplifiée, contenu présent (US-183, US-184)', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'émulation réseau CDP');
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 300, downloadThroughput: (750 * 1024) / 8, uploadThroughput: (250 * 1024) / 8 });
    await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { effectiveType: '3g', saveData: true, addEventListener() {} } }));
    const started = Date.now();
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(Date.now() - started).toBeLessThan(10_000);
    await expect(page.locator('html')).toHaveAttribute('data-quality', 'low');
  });
});

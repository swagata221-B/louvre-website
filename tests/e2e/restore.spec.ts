import { expect, test, type Page } from '@playwright/test';

// Restore a masterpiece: the visitor cleans a simulated surface off Liberty Leading the People.
const reach = async (page: Page) => {
  await page.goto('/');
  await page.evaluate(() => { const el = document.querySelector('#restore') as HTMLElement; scrollTo(0, el.getBoundingClientRect().top + scrollY); });
  await expect.poll(() => page.evaluate(() => window.__restore?.phase())).toBe('dust');
};
const phase = (page: Page) => page.evaluate(() => window.__restore!.phase());
const cov = (page: Page) => page.evaluate(() => window.__restore!.cov());

const sweep = async (page: Page, rows: number, until?: () => Promise<boolean>) => {
  const box = (await page.locator('.bf-rs-canvas').boundingBox())!;
  for (let r = 0; r < rows; r++) {
    if (until && await until()) return;
    const y = box.y + box.height * (0.04 + 0.92 * (r + 0.5) / rows);
    await page.mouse.move(box.x + box.width * 0.03, y); await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.97, y, { steps: 12 }); await page.mouse.up();
  }
};

test('dust first, then varnish: the visitor cleans the painting and compares before and after', async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await reach(page);
  const section = page.locator('#restore');
  await expect(section.getByRole('heading', { name: 'Restore a masterpiece' })).toBeVisible();
  await expect(section).toContainText('Educational simulation');
  // The swab cannot reach varnish under dust.
  await section.getByRole('button', { name: /Solvent swab/ }).click();
  await sweep(page, 2);
  await expect(section.getByRole('status')).toContainText('Dust first');
  expect((await cov(page)).varnish).toBeLessThan(0.02);
  // The soft brush lifts the dust, over several passes.
  await section.getByRole('button', { name: /Soft brush/ }).click();
  await expect(section.getByRole('button', { name: /Soft brush/ })).toHaveAttribute('aria-pressed', 'true');
  await sweep(page, 9);
  const once = (await cov(page)).dust;
  expect(once).toBeGreaterThan(0.2);
  await sweep(page, 9, async () => (await phase(page)) !== 'dust');
  await sweep(page, 9, async () => (await phase(page)) !== 'dust');
  await expect.poll(() => phase(page)).toBe('varnish');
  await expect(section.getByRole('status')).toContainText('The dust is off');
  // The UV lamp finds the later retouches in the dress.
  await section.getByRole('button', { name: /UV lamp/ }).click();
  const box = (await page.locator('.bf-rs-canvas').boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.46, { steps: 4 });
  await expect(section.getByRole('status')).toContainText('retouches');
  // The swab thins the varnish; the last of it comes away by itself.
  await section.getByRole('button', { name: /Solvent swab/ }).click();
  for (let k = 0; k < 5 && (await phase(page)) === 'varnish'; k++) await sweep(page, 12, async () => (await phase(page)) !== 'varnish');
  await expect.poll(() => phase(page), { timeout: 10_000 }).toBe('done');
  expect(await cov(page)).toEqual({ dust: 1, varnish: 1, retouch: 1 });
  const slider = section.getByRole('slider', { name: /Compare the simulated surface/ });
  await expect(slider).toBeVisible();
  await expect(section.locator('.bf-rs-tag.is-before')).toHaveText('Simulated surface');
  await expect(section.locator('.bf-rs-tag.is-after')).toHaveText('Photograph');
  await expect(section.locator('.bf-rs-tools')).toBeHidden();
  await slider.focus(); await page.keyboard.press('Home');
  await expect(slider).toHaveValue('0');
  await expect(section.getByRole('link', { name: /Louvre’s account/ })).toHaveAttribute('href', /^https:\/\/www\.louvre\.fr\//);
  await section.getByRole('button', { name: 'Start again' }).click();
  await expect.poll(() => cov(page)).toEqual({ dust: 0, varnish: 0, retouch: 0 });
  expect(errors).toEqual([]);
});

test('a keyboard visitor can have it cleaned automatically', async ({ page }) => {
  test.setTimeout(90_000);
  await reach(page);
  const auto = page.getByRole('button', { name: 'Clean it for me' });
  await auto.focus(); await page.keyboard.press('Enter');
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe('done');
  await expect(page.getByRole('slider', { name: /Compare the simulated surface/ })).toBeVisible();
});

test('after the cleaning: the restored painting opens zoomable, and the visitor moves on to closing time', async ({ page }) => {
  test.setTimeout(90_000);
  // Stand-in for the slot restore:liberty-2024, which is filled from Wikimedia Commons on a machine that can reach it.
  const fs = await import('node:fs');
  const body = fs.readFileSync('public/images/restore/liberty.webp');
  await page.route('**/restore/liberty-2024-*.webp', r => r.fulfill({ contentType: 'image/webp', body }));
  await reach(page);
  await page.getByRole('button', { name: 'Clean it for me' }).click();
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe('done');
  await page.getByRole('button', { name: 'View the restored painting' }).click();
  const dialog = page.getByRole('dialog', { name: /after its 2024 restoration/ });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('not the simulation');
  await dialog.getByRole('button', { name: 'Zoom in' }).click();
  await expect(dialog.locator('img')).toHaveAttribute('src', /liberty-2024-4800\.webp$/);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: 'The museum is closing' }).click();
  await expect.poll(() => page.evaluate(() => Math.abs(document.querySelector('.bf-invite')!.getBoundingClientRect().top)), { timeout: 10_000 }).toBeLessThan(4);
});

test('without the restored file, no button for it appears', async ({ page }) => {
  test.setTimeout(90_000);
  await reach(page);
  await page.getByRole('button', { name: 'Clean it for me' }).click();
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe('done');
  await expect(page.getByRole('button', { name: 'The museum is closing' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'View the restored painting' })).toHaveCount(0);
});

test.describe('on a 390px touch screen', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('the painting, tools and note fit the width', async ({ page }) => {
    await reach(page);
    const frame = (await page.locator('.bf-rs-frame').boundingBox())!;
    expect(frame.width).toBeGreaterThan(330); expect(frame.x + frame.width).toBeLessThanOrEqual(390);
    for (const name of [/Soft brush/, /Solvent swab/, /UV lamp/]) {
      const b = (await page.getByRole('button', { name }).boundingBox())!;
      expect(b.height).toBeGreaterThanOrEqual(44); expect(b.x + b.width).toBeLessThanOrEqual(390);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
});

test('the soft brush is already in hand, with one instruction on the painting', async ({ page }) => {
  await reach(page);
  await expect(page.getByRole('button', { name: /Soft brush/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.bf-rs-cue')).toHaveText('Drag to lift the dust');
});

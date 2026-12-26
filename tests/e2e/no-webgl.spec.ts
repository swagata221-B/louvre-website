import { expect, test } from '@playwright/test';

// Without WebGL: the website's 3D chapters show their stills, the restoration its simple comparison,
// and the game says what is needed and offers a way back.
// Keeps the browser the config chose (PW_CHROMIUM on some machines) and only switches the 3D APIs off.
const exe = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.PW_CHROMIUM;
test.use({ launchOptions: { ...(exe ? { executablePath: exe } : {}), args: ['--disable-gpu', '--disable-webgl', '--disable-webgl2', '--disable-3d-apis'] } });

test('without WebGL the restoration falls back to a comparison and After Closing still works', async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(() => !!document.createElement('canvas').getContext('webgl'))).toBe(false);
  await page.evaluate(() => { const el = document.querySelector('#restore')!; scrollTo(0, el.getBoundingClientRect().top + scrollY); });
  await expect(page.getByRole('slider', { name: 'Compare the simulated varnish with the photograph' })).toBeVisible();
  const close = page.getByRole('button', { name: 'Close the museum' });
  await close.scrollIntoViewIfNeeded(); await close.focus(); await page.keyboard.press('Enter');
  await expect(page.locator('.bf-invite')).toHaveAttribute('data-stage', 'night', { timeout: 10_000 });
});

test('without WebGL the game explains itself and links back', async ({ page }) => {
  await page.goto('/play/');
  await page.getByRole('button', { name: 'Start your first shift' }).click();
  await expect(page.getByRole('heading', { name: 'This browser cannot open the 3D museum' })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('link', { name: 'Return to the exhibition' })).toHaveAttribute('href', '../');
  await expect(page.getByRole('link', { name: 'See your shift results' })).toHaveAttribute('href', '../more/#living-canvas');
});

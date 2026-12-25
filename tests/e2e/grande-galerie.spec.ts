import { expect, test, type Page } from '@playwright/test';

// The Grande Galerie in 3D: a scroll-driven walk along three bays, with works revealed and inspected.
const toShot = async (page: Page, s: number) => {
  await page.evaluate(v => { const el = document.querySelector('.bf-gg') as HTMLElement; scrollTo(0, el.getBoundingClientRect().top + scrollY + v * (el.offsetHeight - innerHeight) + 1); }, s);
  await page.waitForTimeout(1500);
};

test('the Grande Galerie reveals a work in each bay, inspects it and leads into Room 711', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  await toShot(page, 0);
  await expect(page.locator('.bf-gg-title')).toHaveAttribute('data-on', '');
  await expect(page.getByRole('heading', { name: 'The Grande Galerie' })).toBeVisible();
  // Room 710: La Belle Ferronnière is revealed as the camera turns to her.
  await toShot(page, 0.21);
  const reveal = page.locator('.bf-gg-reveal[data-on]');
  await expect(reveal.getByRole('heading', { name: 'La Belle Ferronnière' })).toBeVisible();
  await expect(reveal).toContainText('Leonardo da Vinci');
  await reveal.getByRole('button', { name: 'Look closer' }).click();
  const dialog = page.getByRole('dialog', { name: 'La Belle Ferronnière' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('link', { name: /Louvre’s website/ })).toHaveAttribute('href', /^https:\/\/www\.louvre\.fr\//);
  await expect(dialog.getByRole('button', { name: 'Back to the gallery' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  // Room 712 and Room 716 each reveal their own work.
  await toShot(page, 0.52);
  await expect(page.locator('.bf-gg-reveal[data-on] h3')).toHaveText('The Virgin Appearing to Saint Luke and Saint Catherine');
  await toShot(page, 0.8);
  await expect(page.locator('.bf-gg-reveal[data-on] h3')).toHaveText('The Birth of the Virgin');
  // Every painting can be inspected from the keyboard list; each links its Louvre collections record.
  await page.locator('.bf-gg-all summary').click();
  const items = page.locator('.bf-gg-all li button');
  await expect(items).toHaveCount(24);
  await items.filter({ hasText: 'The Flood' }).click();
  await expect(page.getByRole('dialog', { name: 'The Flood' }).getByRole('link', { name: /collections record/ })).toHaveAttribute('href', 'https://collections.louvre.fr/en/ark:/53355/cl010062394');
  await page.getByRole('button', { name: 'Back to the gallery' }).click();
  // The walk ends at the doorway to Room 711.
  await toShot(page, 1);
  await page.locator('.bf-gg-door').getByRole('button', { name: 'Enter Room 711' }).click();
  await expect(page).toHaveURL(/#room711-entrance$/);
  await expect.poll(() => page.locator('.bf-room3d').evaluate(el => Math.abs(el.getBoundingClientRect().top)), { timeout: 15_000 }).toBeLessThan(4);
  expect(errors).toEqual([]);
});

test('the museum map walks into the Grande Galerie', async ({ page }) => {
  await page.goto('/#louvre-grande-galerie');
  await page.locator('.bf-lm').getByRole('button', { name: 'Walk the Grande Galerie' }).click();
  await expect(page.locator('.bf-lm')).toHaveCount(0);
  await expect.poll(() => page.locator('.bf-gg').evaluate(el => Math.abs(el.getBoundingClientRect().top)), { timeout: 15_000 }).toBeLessThan(4);
  await expect(page.locator('.bf-gg-title')).toHaveAttribute('data-on', '');
});

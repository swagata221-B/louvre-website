import { expect, test } from '@playwright/test';

test('the Grand Louvre tour loads every level and opens the museum map', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/play/');
  await page.getByRole('button', { name: 'Choose another game mode' }).click();
  await page.getByRole('button', { name: 'Enter the museum' }).click();
  await expect(page.locator('.lv-loading')).toBeHidden({ timeout: 200_000 });
  await expect(page.getByText('Cour Napoléon').first()).toBeVisible();
  await page.getByRole('button', { name: 'Close panel' }).click();
  await page.keyboard.press('m');
  await expect(page.getByRole('heading', { name: 'Plan du musée' })).toBeVisible();
  await page.getByPlaceholder('Search a room number, artwork or artist…').fill('Mona');
  await page.getByRole('button', { name: /Mona Lisa/ }).click();
  await expect(page.getByRole('heading', { name: 'Room 711 · Salle des États' })).toBeVisible();
});

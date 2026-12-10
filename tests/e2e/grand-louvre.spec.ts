import { expect, test } from '@playwright/test';

test('the Grand Louvre tour loads every level and opens the museum map', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/play/');
  await page.getByRole('button', { name: 'Choose another game mode' }).click();
  await page.getByRole('button', { name: 'Enter the museum' }).click();
  await expect(page.locator('.lv-loading')).toBeHidden({ timeout: 200_000 });
  await expect(page.getByText('Cour Napoléon').first()).toBeVisible();
  await page.getByRole('button', { name: 'Close panel' }).click();
  const minimap = page.locator('.lv-minimap svg');
  for (const [key, direction] of [['ArrowLeft', -1], ['ArrowRight', 1]] as const) {
    const pose = await minimap.evaluate((svg: SVGSVGElement) => {
      const bounds = svg.viewBox.baseVal;
      const map = svg.querySelector('g')!;
      return { x: bounds.x, z: bounds.y, angle: map.transform.baseVal.getItem(0).angle };
    });
    await page.keyboard.down(key);
    try {
      await expect.poll(async () => minimap.evaluate((svg: SVGSVGElement, start) => {
        const bounds = svg.viewBox.baseVal;
        const radians = start.angle * Math.PI / 180;
        return start.direction * ((bounds.x - start.x) * Math.cos(radians) - (bounds.y - start.z) * Math.sin(radians));
      }, { ...pose, direction }), { timeout: 30_000 }).toBeGreaterThan(1);
    } finally {
      await page.keyboard.up(key);
    }
  }
  await page.keyboard.press('m');
  await expect(page.getByRole('heading', { name: 'Plan du musée' })).toBeVisible();
  await page.getByPlaceholder('Search a room number, artwork or artist…').fill('Mona');
  await page.getByRole('button', { name: /Mona Lisa/ }).click();
  await expect(page.getByRole('heading', { name: 'Room 711 · Salle des États' })).toBeVisible();
});

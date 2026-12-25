import { expect, test } from '@playwright/test';

// After closing: the visitor switches the galleries off, the night shift begins, and the shift opens the game.
test('holding Close the museum puts out the lights, then Start your shift hands over to the game', async ({ page }) => {
  test.setTimeout(60_000);
  await page.route('**/play/**', r => r.fulfill({ contentType: 'text/html', body: '<title>Louvre Guardian</title>' }));
  await page.goto('/');
  const section = page.locator('.bf-invite');
  await section.scrollIntoViewIfNeeded();
  await expect(section).toHaveAttribute('data-stage', 'open');
  const close = page.getByRole('button', { name: 'Close the museum' });
  // A tap is not enough: the button must be held.
  await close.click();
  await expect(section).toHaveAttribute('data-stage', 'open');
  const b = (await close.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(1100); await page.mouse.up();
  await expect(section).toHaveAttribute('data-stage', /closing|night/);
  await expect(section).toHaveAttribute('data-stage', 'night', { timeout: 8000 });
  await expect(section.getByRole('status')).toContainText('The galleries are dark');
  await expect(close).toHaveCount(0);
  await section.getByRole('link', { name: 'Start your shift' }).click();
  await expect(section).toHaveAttribute('data-stage', 'handover');
  await expect(section.getByRole('status')).toContainText('humidity alarm, Room 711');
  await page.waitForURL(/\/play\/$/, { timeout: 8000 });
});

test('a keyboard visitor closes the museum with Enter', async ({ page }) => {
  await page.goto('/');
  const close = page.getByRole('button', { name: 'Close the museum' });
  await close.scrollIntoViewIfNeeded(); await close.focus(); await page.keyboard.press('Enter');
  await expect(page.locator('.bf-invite')).toHaveAttribute('data-stage', 'night', { timeout: 8000 });
  await expect(page.getByRole('link', { name: 'Start your shift' }).last()).toHaveAttribute('href', '/play/');
});

import { expect, test, type Page } from '@playwright/test';

// Louvre — Beyond the Frame: the standalone cinematic website at /.
const scrollFilm = async (page: Page, p: number) => {
  await page.evaluate(v => { const el = document.querySelector('.bf-film') as HTMLElement; window.scrollTo(0, el.offsetTop + v * (el.offsetHeight - window.innerHeight)); }, p);
  await page.waitForTimeout(2500);
};
const cssVar = (page: Page, name: string) => page.locator('.bf-stage').evaluate((el, n) => Number(getComputedStyle(el).getPropertyValue(n)), name);

test('the website never loads the game', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', r => requests.push(new URL(r.url()).pathname));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Louvre/ })).toBeVisible();
  await scrollFilm(page, 0.6);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(1500);
  const game = requests.filter(p => /three-|\/game-|\/play\/|\/artwork\/collection\/|\/src\/(louvre|engine|world|app|ui|cinematic)\//.test(p));
  expect(game).toEqual([]);
});

test('the film plays forward and in reverse, and the doors open with the scroll', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await scrollFilm(page, 0.55);
  expect(await cssVar(page, '--door-open')).toBeLessThan(0.05);
  await scrollFilm(page, 0.62);
  const half = await cssVar(page, '--door-open');
  expect(half).toBeGreaterThan(0.3); expect(half).toBeLessThan(0.95);
  await scrollFilm(page, 0.7);
  expect(await cssVar(page, '--door-open')).toBeGreaterThan(0.95);
  await scrollFilm(page, 0.55); // reverse closes them again
  expect(await cssVar(page, '--door-open')).toBeLessThan(0.05);
  await scrollFilm(page, 0);
  expect(await cssVar(page, '--title-o')).toBeGreaterThan(0.95);
});

test('explore the masterpieces: details, inspector, timeline, guide and quiz, then the invitation to play', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  const story = page.locator('.bf-story-mona-lisa');
  await story.scrollIntoViewIfNeeded();
  // The middle of step 2 of 8 (Sfumato), measured on the story itself so it holds whatever the step height.
  await page.evaluate(() => { const el = document.querySelector('.bf-story-mona-lisa') as HTMLElement; window.scrollTo(0, el.offsetTop + (el.offsetHeight - window.innerHeight) * 1.5 / 8); });
  await expect(page.locator('.bf-detail.show h3')).toHaveText('Sfumato', { timeout: 10_000 });
  await page.waitForTimeout(1500); // a detail counts once it has been looked at
  await page.evaluate(() => { const el = document.querySelector('.bf-story-mona-lisa') as HTMLElement; window.scrollTo(0, el.offsetTop + el.offsetHeight - window.innerHeight - 5); });
  await page.getByRole('button', { name: 'Open the painting' }).first().click();
  await expect(page.getByRole('dialog', { name: 'Mona Lisa' })).toBeVisible();
  await page.getByRole('tab', { name: 'Conservation lab' }).click();
  await expect(page.getByText(/Educational model/)).toBeVisible();
  await page.getByRole('button', { name: 'Back to the exhibition' }).click();
  // The timeline, the guide and the Living Canvas live on the second page.
  await page.goto('/more/');
  await expect(page.locator('.bf-time')).toBeAttached();
  await page.getByRole('heading', { name: 'Ask the museum guide' }).scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Who stole the Mona Lisa?' }).click();
  await expect(page.locator('.bf-a').first()).toContainText('Peruggia');
  await page.goto('/#quiz');
  await page.getByRole('button', { name: 'A poplar wood panel' }).click();
  await expect(page.getByText('Right.')).toBeVisible();
  const play = page.getByRole('link', { name: 'Start your shift' }).last();
  await play.scrollIntoViewIfNeeded();
  await expect(play).toHaveAttribute('href', '/play/');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('lg-heritage-v1') || '{}'));
  expect(saved.knowledge).toContain('mona-sfumato');
});


test('new cinematic corridor and Salle des États appear and reverse', async ({page}) => {
  await page.goto('/');
  await scrollFilm(page, 0.48);
  expect(await cssVar(page, '--corridor-o')).toBeGreaterThan(0.9);
  await scrollFilm(page, 0.55);
  expect(await cssVar(page, '--corridor-o')).toBeLessThan(0.05);
  await scrollFilm(page, 0.92);
  expect(await cssVar(page, '--room-o')).toBeGreaterThan(0.9);
  await scrollFilm(page, 0.78);
  expect(await cssVar(page, '--room-o')).toBeLessThan(0.05);
});


test('mobile visitors can navigate directly to the exhibition', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('link', { name: /Skip to exhibition/ }).click();
  await expect(page).toHaveURL(/#exhibition$/);
  await expect(page.getByRole('heading', { name: 'Inside Room 711' })).toBeVisible();
  await expect(page.locator('.bf-collection-card')).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2)).toBeTruthy();
});


test('optional study requires consent and a complete pre-test',async({page})=>{await page.goto('/#learning-study');const begin=page.getByRole('button',{name:'Begin pre-test'});await expect(begin).toBeDisabled();await page.getByRole('checkbox',{name:/18 or older/}).check();await begin.click();const submit=page.getByRole('button',{name:'Submit pre-test'});await expect(submit).toBeDisabled();for(const f of await page.locator('.bf-study fieldset').all())await f.getByRole('radio').first().check();await submit.click();await expect(page.getByText('Pre-test saved without feedback.',{exact:false})).toBeVisible();await page.reload();await expect(page.getByText('Pre-test saved without feedback.',{exact:false})).toBeVisible();});

test('active study hides practice quiz feedback across reload and restores it on withdrawal',async({page})=>{await page.goto('/#learning-study');await page.getByRole('checkbox',{name:/18 or older/}).check();await page.getByRole('button',{name:'Begin pre-test'}).click();await expect(page.getByRole('heading',{name:'Practice quiz paused'})).toBeVisible();await expect(page.locator('.bf-quiz .bf-options')).toHaveCount(0);await page.reload();await expect(page.getByRole('heading',{name:'Practice quiz paused'})).toBeVisible();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Delete my assessment data'}).click();await expect(page.locator('.bf-quiz .bf-options')).toBeVisible();});

test('Room 711 stops lead from the entrance to the Mona Lisa, across the room to the Cana, and into its exhibit', async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => sessionStorage.setItem('bf-loader-seen', '1'));
  await page.goto('/#room711-entrance');
  const dock = page.locator('.bf-r3-dock');
  const here = () => dock.locator('a[aria-current="location"]');
  await expect(here()).toHaveAttribute('aria-label', 'Entrance', { timeout: 10_000 });
  await dock.getByRole('button', { name: 'Walk to the Mona Lisa' }).click();
  await expect(here()).toHaveAttribute('aria-label', 'Mona Lisa', { timeout: 10_000 });
  await expect(page).toHaveURL(/#room711-mona-lisa$/);
  await dock.getByRole('button', { name: 'Look across the room' }).click();
  await expect(dock.getByRole('button', { name: 'Walk to the Cana' })).toBeVisible({ timeout: 10_000 });
  await dock.getByRole('button', { name: 'Walk to the Cana' }).click();
  await expect(here()).toHaveAttribute('aria-label', 'The Wedding Feast at Cana', { timeout: 10_000 });
  await dock.getByRole('button', { name: 'Inspect the Cana' }).click();
  await expect(page).toHaveURL(/#conservation$/);
  // Through the frame: focus lands on the exhibit once the passage has played (slower where frames are scarce).
  await expect(page.locator('#bf-layers-title')).toBeInViewport({ timeout: 30_000 });
  await expect(page.locator('#bf-layers-title')).toBeFocused({ timeout: 30_000 });
  await page.getByRole('tab', { name: /Varnish/ }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: /Paint/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#bf-layer-panel h3')).toHaveText('Paint');
  const canvas = page.locator('.bf-stack.is-interactive .bf-plate-canvas');
  await expect(async () => {
    const point = await canvas.evaluate(el => {
      const { left, top, right, bottom } = el.getBoundingClientRect();
      for (let y = Math.max(0, Math.ceil(top)); y < Math.min(bottom, innerHeight); y += 6) {
        for (let x = Math.max(0, Math.ceil(left)); x < Math.min(right, innerWidth); x += 6) {
          if (el.contains(document.elementFromPoint(x, y))) return { x, y };
        }
      }
      return null;
    });
    expect(point).not.toBeNull();
    await page.mouse.click(point!.x, point!.y);
    await expect(page.getByRole('tab', { name: /Canvas/ })).toHaveAttribute('aria-selected', 'true', { timeout: 1000 });
  }).toPass({ timeout: 8000 });
  await expect(page.locator('#bf-layer-panel h3')).toHaveText('Canvas');
  await expect(page.locator('.bf-stack .bf-plate-tag')).toHaveText('Canvas');
  await page.getByRole('button', { name: 'Change the room', exact: true }).first().click();
  await page.locator('.bf-slider-main input').fill('72');
  await expect(page.locator('.bf-consequence')).toContainText('Educational simulation');
  await expect(page.locator('.bf-consequence')).toContainText('Damp air');
  // Back returns to the Cana stop; a stop link jumps straight back to the entrance.
  await page.goBack();
  await expect(here()).toHaveAttribute('aria-label', 'The Wedding Feast at Cana', { timeout: 10_000 });
  await dock.getByRole('link', { name: 'Entrance' }).click();
  await expect(here()).toHaveAttribute('aria-label', 'Entrance', { timeout: 10_000 });
});

test('the visitor map in Chapters walks the 3D room to a stop and follows Back', async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => sessionStorage.setItem('bf-loader-seen', '1'));
  await page.goto('/');
  await page.getByRole('button', { name: 'Chapters' }).click();
  const map = page.locator('.bf-map');
  await expect(map.getByRole('button', { name: /Entrance/ })).toBeFocused();
  await map.getByRole('button', { name: /The Wedding Feast at Cana/ }).click();
  await expect(page.locator('#bf-index')).toHaveCount(0);
  await expect(page).toHaveURL(/#room711-cana$/);
  await expect(page.locator('.bf-r3-stops a[aria-current="location"]')).toHaveAttribute('aria-label', 'The Wedding Feast at Cana', { timeout: 10_000 });
  await page.getByRole('button', { name: 'Chapters' }).click();
  await expect(map.locator('[aria-current="location"]')).toContainText('The Wedding Feast at Cana');
  await map.getByRole('button', { name: /Mona Lisa/ }).click();
  await expect(page.locator('.bf-r3-stops a[aria-current="location"]')).toHaveAttribute('aria-label', 'Mona Lisa', { timeout: 10_000 });
  await page.goBack();
  await expect(page.locator('.bf-r3-stops a[aria-current="location"]')).toHaveAttribute('aria-label', 'The Wedding Feast at Cana', { timeout: 10_000 });
});

test('the phone exhibit frames the Cana before its touch controls', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => sessionStorage.setItem('bf-loader-seen', '1'));
  await page.goto('/#room711-cana');
  await page.getByRole('button', { name: 'Inspect the Cana' }).click();
  const stage = page.locator('.bf-layers-stage');
  await expect(stage.getByRole('heading', { name: 'Beyond the canvas' })).toBeFocused();
  const painting = stage.locator('.bf-frame-target');
  const controls = stage.getByRole('group', { name: 'Parts of this exhibit' });
  await expect(painting).toBeInViewport({ ratio: 0.95 });
  await expect(controls).toBeInViewport();
  const paintingBounds = await painting.boundingBox();
  const controlsBounds = await controls.boundingBox();
  expect(paintingBounds!.y + paintingBounds!.height).toBeLessThan(controlsBounds!.y);
  expect(await stage.getByRole('tab', { name: /Varnish/ }).evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
  await controls.getByRole('button', { name: 'Change the room' }).click();
  await expect(painting).toBeInViewport({ ratio: 0.95 });
  await expect(stage.getByRole('slider', { name: /Relative humidity/ })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Room 711 night shift switches the room off and Begin the night shift starts Night Shift in the game', async ({ page }) => {
  test.setTimeout(300_000);
  await page.addInitScript(() => sessionStorage.setItem('bf-loader-seen', '1'));
  await page.goto('/#room711-cana');
  const toggle = page.getByRole('button', { name: 'Night shift' });
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await toggle.focus();
  await page.keyboard.press('Enter');
  const lightsOn = page.getByRole('button', { name: 'Lights on' });
  await expect(lightsOn).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.bf-r3-cctv')).toContainText('after closing');
  await expect(page.locator('.bf-room3d [aria-live="polite"]')).toHaveText(/Night shift on/);
  // Lights on returns the room to the day route.
  await lightsOn.click();
  await expect(page.locator('.bf-r3-cctv')).toHaveCount(0);
  await expect(page.locator('.bf-r3-dock').getByRole('button', { name: 'Inspect the Cana' })).toBeVisible();
  // Night again, then into the game: the title screen is skipped and Night Shift (story mode) starts.
  await toggle.click();
  await page.locator('.bf-r3-dock').getByRole('link', { name: 'Begin the night shift' }).click();
  await expect(page).toHaveURL(/\/play\/\?mode=night$/);
  await expect(page.locator('.lv-loading')).toBeHidden({ timeout: 240_000 });
  await expect.poll(() => page.evaluate(() => (window as unknown as { __louvre?: { getState(): { mode: string } } }).__louvre?.getState().mode), { timeout: 30_000 }).toBe('story');
  await expect(page.locator('.title-screen')).toHaveCount(0);
});

test('the palace page: choose a wing with the keyboard, and only Room 711 is called explorable in 3D', async ({ page }) => {
  await page.goto('/more/#palace');
  const palace = page.locator('#palace');
  await expect(palace.getByRole('heading', { level: 2, name: 'A palace of masterpieces' })).toBeVisible();
  await expect(palace.getByRole('heading', { level: 3, name: 'The Denon wing' })).toBeVisible();
  await palace.getByRole('button', { name: 'Sully' }).focus();
  await page.keyboard.press('Enter');
  await expect(palace.getByRole('button', { name: 'Sully' })).toHaveAttribute('aria-pressed', 'true');
  await expect(palace.getByRole('heading', { level: 3, name: 'The Sully wing' })).toBeVisible();
  await expect(palace.getByText('Venus de Milo')).toBeVisible();
  await expect(palace.getByText('Explorable in 3D on this site')).toHaveCount(0);
  await palace.getByRole('button', { name: 'Denon' }).click();
  await expect(palace.getByText('Explorable in 3D on this site')).toHaveCount(1);
  await expect(page.locator('#architecture li')).toHaveCount(8);
  for (const href of await page.locator('#architecture a').evaluateAll(as => as.map(a => (a as HTMLAnchorElement).href))) expect(href).toMatch(/louvre\.fr\//);
  await expect(page.locator('#about').getByRole('heading', { name: 'Credits' })).toBeVisible();
});

test('on a phone, neither page scrolls sideways and the title fits', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  for (const path of ['/', '/more/']) {
    await page.goto(path);
    await page.waitForTimeout(1500);
    for (const at of [0, 0.25, 0.5, 0.75, 1]) {
      await page.evaluate(v => window.scrollTo(0, v * (document.documentElement.scrollHeight - innerHeight)), at);
      await page.waitForTimeout(300);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(wide, `${path} at ${at}`).toBeLessThanOrEqual(1);
    }
  }
  await page.goto('/');
  const giant = await page.locator('.bf-giant span').evaluate(el => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, vw: innerWidth }; });
  expect(giant.left).toBeGreaterThanOrEqual(0);
  expect(giant.right).toBeLessThanOrEqual(giant.vw);
  await ctx.close();
});

test('pages carry a sharing card and their own descriptions', async ({ page }) => {
  const descs: string[] = [];
  for (const path of ['/', '/more/']) {
    await page.goto(path);
    expect(await page.locator('meta[property="og:image"]').getAttribute('content')).toMatch(/social-card\.jpg$/);
    descs.push((await page.locator('meta[name="description"]').getAttribute('content')) ?? '');
  }
  expect(new Set(descs).size).toBe(2);
});

test('on a phone, the second page keeps its sections one tap away', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto('/more/');
  const toggle = page.getByRole('button', { name: 'Sections' });
  await expect(toggle).toBeVisible();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('navigation', { name: 'Sections on this page' }).getByRole('link', { name: 'The palace' }).click();
  await expect(page.getByRole('navigation', { name: 'Sections on this page' })).toHaveCount(0);
  await expect(page.locator('#palace')).toBeInViewport();
  await ctx.close();
});

test('both pages keep the night background behind every section', async ({ page }) => {
  for (const path of ['/', '/more/']) {
    await page.goto(path);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor), path).toBe('rgb(7, 13, 26)');
  }
});

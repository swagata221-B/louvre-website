// Uncut recording of the visitor journey with real input: the opening, Enter the Louvre, the Grande Galerie
// (scroll and inspect), Restore a masterpiece (brush, swab, UV, compare), After Closing (hold, torch) and the
// hand-over into the game's first shift.
//   npm run build, then: npx vite preview --configLoader runner --port 5400 --strictPort
//   node scripts/qa/record-journey.mjs d      desktop 1280×720 → output/recordings/journey-d/*.webm
//   node scripts/qa/record-journey.mjs m      phone 390×844, touch input
// Env: SITE (default http://127.0.0.1:5400/), CHROME (a Chrome path; default Playwright's Chromium), CHROME_ARGS.
import { chromium } from 'playwright';
const mobile = process.argv[2] === 'm', dir = `output/recordings/journey-${mobile ? 'm' : 'd'}`;
const SITE = process.env.SITE ?? 'http://127.0.0.1:5400/';
const vp = mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 };
const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: (process.env.CHROME_ARGS ?? '--ignore-gpu-blocklist').split(' ') });
const ctx = await browser.newContext({ viewport: vp, ...(mobile ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}), recordVideo: { dir, size: vp } });
const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
const cdp = await ctx.newCDPSession(page);
const t0 = Date.now(); const log = m => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6), m);
const wait = ms => page.waitForTimeout(ms);
const press = async loc => { await loc.scrollIntoViewIfNeeded(); if (mobile) await loc.tap(); else { await loc.hover(); await wait(300); await loc.click(); } };
// A visitor's scroll: wheel notches on desktop, a finger swipe on the phone.
const scroll = async (px, steps = 10) => {
  if (mobile) { // real touch events: synthesized scroll gestures do not scroll in every browser setup
    const x = vp.width / 2, y0 = vp.height * 0.78, n = 14;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
    for (let k = 1; k <= n; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 - (px * k) / n }] }); await wait(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  else for (let i = 0; i < steps; i++) { await page.mouse.wheel(0, px / steps); await wait(60); }
};
const stroke = async (b, u0, u1, v, wob = 0.012, ms = 700) => {
  const n = Math.round(ms / 45), pt = k => { const t = k / n; return [b.x + b.width * (u0 + (u1 - u0) * t), b.y + b.height * (v + wob * Math.sin(t * 7.5))]; };
  let [x, y] = pt(0);
  if (mobile) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); else { await page.mouse.move(x, y, { steps: 3 }); await page.mouse.down(); }
  for (let k = 1; k <= n; k++) { [x, y] = pt(k); if (mobile) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] }); else await page.mouse.move(x, y); await wait(18); }
  if (mobile) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); else await page.mouse.up();
};
const phase = () => page.evaluate(() => window.__restore?.phase());

await page.goto(SITE); log('open');
await page.waitForFunction(() => document.querySelector('.bf-stage')?.dataset.reveal === 'done', null, { timeout: 30000 }); await wait(2200); log('opening done');
await press(page.getByRole('button', { name: 'Enter the Louvre' })); log('enter');
await page.waitForFunction(() => !document.querySelector('.bf-door2'), null, { timeout: 30000 }); await wait(1500); log('in the Grande Galerie');
for (let i = 0; i < 7; i++) { await scroll(mobile ? 560 : 420); await wait(700); }
const look = page.locator('.bf-gg').getByRole('button', { name: /Look closer/ }).first();
if (await look.isVisible().catch(() => false)) { await press(look); log('inspect'); await wait(3500); await press(page.getByRole('button', { name: 'Back to the gallery' })); }
for (let i = 0; i < 6; i++) { await scroll(mobile ? 520 : 420); await wait(450); }
log('chapters'); await press(page.getByRole('button', { name: 'Chapters' }).first());
await press(page.getByRole('link', { name: /Restore a masterpiece/ }).first());
await page.waitForFunction(() => window.__restore?.phase() === 'dust', null, { timeout: 30000 }); await wait(1200); log('restore');
const b = await page.locator('.bf-rs-canvas').boundingBox();
for (let r = 0, k = 0; k < 30 && (await phase()) === 'dust'; k++, r++) { const v = 0.07 + 0.86 * ((r % 6) + (Math.floor(r / 6) % 2) * 0.5) / 6; await stroke(b, r % 2 ? 0.96 : 0.04, r % 2 ? 0.04 : 0.96, v, 0.03, 650); }
log('dust off'); await wait(2600);
for (let r = 0; r < 4; r++) await stroke(b, r % 2 ? 0.55 : 0.04, r % 2 ? 0.04 : 0.55, 0.1 + 0.8 * r / 3, 0.03, 650);
await press(page.getByRole('button', { name: /UV lamp/ })); log('uv');
if (mobile) await stroke(b, 0.48, 0.6, 0.45, 0.05, 2200);
else for (const [u, v] of [[0.5, 0.4], [0.56, 0.47], [0.6, 0.52], [0.54, 0.44]]) { await page.mouse.move(b.x + b.width * u, b.y + b.height * v, { steps: 24 }); await wait(250); }
await wait(3000);
if ((await page.getByRole('button', { name: /Solvent swab/ }).getAttribute('aria-pressed')) !== 'true') await press(page.getByRole('button', { name: /Solvent swab/ }));
for (let r = 0, k = 0; k < 40 && (await phase()) === 'varnish'; k++, r++) { const v = 0.06 + 0.88 * ((r % 7) + (Math.floor(r / 7) % 2) * 0.5) / 7; await stroke(b, r % 2 ? 0.97 : 0.03, r % 2 ? 0.03 : 0.97, v, 0.03, 650); }
await page.waitForFunction(() => window.__restore.phase() === 'done', null, { timeout: 20000 }); log('cleaned'); await wait(3200);
const s = await page.locator('.bf-rs-split').boundingBox();
await stroke(s, 0.5, 0.15, 0.5, 0, 1200); await stroke(s, 0.15, 0.85, 0.5, 0, 1800); await stroke(s, 0.85, 0.5, 0.5, 0, 1000); log('compared');
const zoom = page.getByRole('button', { name: 'View the restored painting' });
if (await zoom.isVisible().catch(() => false)) { await press(zoom); await wait(1500); await press(page.getByRole('button', { name: 'Zoom in' })); await wait(2500); await press(page.getByRole('button', { name: 'Back to the restoration' })); log('restored painting'); }
await press(page.getByRole('button', { name: 'The museum is closing' })); await wait(3000); log('closing time');
const close = page.getByRole('button', { name: 'Close the museum' }); const cb = await close.boundingBox();
if (mobile) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cb.x + cb.width / 2, y: cb.y + cb.height / 2 }] }); await wait(1200); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
else { await page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2, { steps: 12 }); await page.mouse.down(); await wait(1200); await page.mouse.up(); }
await page.waitForFunction(() => document.querySelector('.bf-invite')?.dataset.stage === 'night', null, { timeout: 15000 }); log('night');
if (!mobile) for (const [x, y] of [[0.7, 0.4], [0.55, 0.55], [0.8, 0.5]]) { await page.mouse.move(vp.width * x, vp.height * y, { steps: 30 }); await wait(400); }
else await wait(2500);
await press(page.locator('.bf-invite').getByRole('link', { name: 'Start your shift' })); log('start your shift');
await page.waitForURL(/\/play\/$/, { timeout: 20000 });
await press(page.getByRole('button', { name: /Start your (first )?shift/ }).first()); log('game');
await page.getByRole('button', { name: 'Skip intro' }).waitFor({ timeout: 200000 }); await wait(6000);
await press(page.getByRole('button', { name: 'Skip intro' }));
await page.locator('.lv-dialogue').filter({ hasText: 'humidity alarm in Room 711' }).waitFor({ timeout: 120000 }); log('first shift: the humidity alarm'); await wait(5000);
log('end'); console.log(errs);
await ctx.close(); await browser.close();

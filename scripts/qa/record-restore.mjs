// Uncut recording of "Restore a masterpiece" as a visitor uses it (real mouse on desktop, real touch on a phone).
//   npm run build, then in another terminal: npx vite preview --configLoader runner --port 5400 --strictPort
//   node scripts/qa/record-restore.mjs d        desktop 1280×720  → output/recordings/restore-d/*.webm
//   node scripts/qa/record-restore.mjs m        phone 390×844
// Env: SITE (default http://127.0.0.1:5400/), CHROME (a Chrome/Edge path; default: Playwright's Chromium).
import { chromium } from 'playwright';
const mobile = process.argv[2] === 'm', dir = `output/recordings/restore-${mobile ? 'm' : 'd'}`;
const SITE = process.env.SITE ?? 'http://127.0.0.1:5400/';
const vp = mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 };
const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: vp, ...(mobile ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}), recordVideo: { dir, size: vp } });
const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
const cdp = mobile ? await ctx.newCDPSession(page) : null;
const t0 = Date.now(); const log = m => console.log(((Date.now() - t0) / 1000).toFixed(1), m);
const wait = ms => page.waitForTimeout(ms);
const phase = () => page.evaluate(() => window.__restore.phase());
const press = async loc => { if (mobile) await loc.tap(); else { await loc.hover(); await wait(250); await loc.click(); } };
// One stroke of the hand: down, across with a slight wobble, up. Real touch events on the phone.
const stroke = async (b, u0, u1, v, wob = 0.012, ms = 700) => {
  const n = Math.round(ms / 45), pt = k => { const t = k / n; return [b.x + b.width * (u0 + (u1 - u0) * t), b.y + b.height * (v + wob * Math.sin(t * 7.5))]; };
  let [x, y] = pt(0);
  if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  else { await page.mouse.move(x, y, { steps: 3 }); await page.mouse.down(); }
  for (let k = 1; k <= n; k++) { [x, y] = pt(k);
    if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] }); else await page.mouse.move(x, y);
    await wait(18); }
  if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); else await page.mouse.up();
};
const hover = async (b, u, v, steps = 20) => { if (!mobile) await page.mouse.move(b.x + b.width * u, b.y + b.height * v, { steps }); };

await page.goto(SITE); await wait(1500);
// Start one screen above the chapter and scroll in, the way a visitor arrives.
await page.evaluate(() => { const el = document.querySelector('#restore'); scrollTo(0, el.getBoundingClientRect().top + scrollY - innerHeight * 1.1); });
await wait(1800); log('before');
for (let i = 0; i < 26; i++) { if (mobile) await page.evaluate(() => scrollBy(0, 36)); else await page.mouse.wheel(0, 34); await wait(45); }
await page.evaluate(() => { const el = document.querySelector('#restore'); const d = el.getBoundingClientRect().top; if (Math.abs(d) > 2) scrollBy({ top: d, behavior: 'smooth' }); });
await wait(1500); log('arrive');
await page.waitForFunction(() => window.__restore?.phase() === 'dust', null, { timeout: 20000 }); log('lit');
await wait(1200);
const tools = page.locator('.bf-rs-tools');
const b = await page.locator('.bf-rs-canvas').boundingBox();
// The swab first: the solvent cannot reach varnish under dust.
await press(tools.getByRole('button', { name: /Solvent swab/ })); await wait(400);
await stroke(b, 0.2, 0.5, 0.3); log('dust first'); await wait(2600);
// The soft brush, pass after pass, until the dust sweeps away.
await press(tools.getByRole('button', { name: /Soft brush/ })); await wait(500); log('brush');
for (let r = 0, k = 0; k < 40 && (await phase()) === 'dust'; k++, r++) { const rows = 6, v = 0.07 + 0.88 * ((r % rows) + (Math.floor(r / rows) % 2) * 0.5) / rows; await stroke(b, r % 2 ? 0.96 : 0.04, r % 2 ? 0.04 : 0.96, v, 0.015, 650); }
log('dust off'); await wait(3000);
// The swab thins the varnish: the colour comes back.
await press(tools.getByRole('button', { name: /Solvent swab/ })); await wait(400); log('swab');
for (let r = 0; r < 5; r++) await stroke(b, r % 2 ? 0.55 : 0.04, r % 2 ? 0.04 : 0.55, 0.08 + 0.84 * r / 4, 0.012, 650);
await wait(1800);
// The UV lamp over the dress.
await press(tools.getByRole('button', { name: /UV lamp/ })); log('uv');
if (mobile) { await stroke(b, 0.48, 0.6, 0.45, 0.05, 2200); }
else { await hover(b, 0.42, 0.3, 15); for (const [u, v] of [[0.5, 0.4], [0.56, 0.47], [0.6, 0.52], [0.54, 0.44]]) { await hover(b, u, v, 28); await wait(250); } }
await wait(2800); log('found');
await press(tools.getByRole('button', { name: /Solvent swab/ })); await wait(400);
for (let r = 0, k = 0; k < 50 && (await phase()) === 'varnish'; k++, r++) { const rows = 7, v = 0.06 + 0.9 * ((r % rows) + (Math.floor(r / rows) % 2) * 0.5) / rows; await stroke(b, r % 2 ? 0.97 : 0.03, r % 2 ? 0.03 : 0.97, v, 0.012, 650); }
log('finale'); await page.waitForFunction(() => window.__restore.phase() === 'done', null, { timeout: 15000 }); await wait(2600); log('done');
// Compare: drag the line.
const s = page.locator('.bf-rs-split'); const sb = await s.boundingBox();
if (mobile) { await stroke(sb, 0.5, 0.12, 0.5, 0, 1400); await stroke(sb, 0.12, 0.88, 0.5, 0, 2200); await stroke(sb, 0.88, 0.45, 0.5, 0, 1400); }
else { await page.mouse.move(sb.x + sb.width * 0.5, sb.y + sb.height * 0.5, { steps: 10 }); await page.mouse.down();
  for (const u of [0.12, 0.88, 0.45]) { await page.mouse.move(sb.x + sb.width * u, sb.y + sb.height * 0.5, { steps: 60 }); await wait(500); } await page.mouse.up(); }
log('compared'); await wait(1200);
if (mobile) { await page.evaluate(() => document.querySelector('.bf-rs-fact').scrollIntoView({ behavior: 'smooth', block: 'center' })); }
else await page.locator('.bf-rs-fact').hover();
await wait(3500); log('end');
console.log(errs);
await ctx.close(); await browser.close();

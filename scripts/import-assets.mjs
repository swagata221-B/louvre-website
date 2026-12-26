// Import licensed high-definition assets into the website without touching gallery code.
// Each gallery reads fixed file names (its "slots"); importing a file overwrites that slot and
// records its source and licence in assets/ASSET_CREDITS.json.
//
//   node scripts/import-assets.mjs <slot> <file> --source <url> --license <id> [--author <name>]
//
// Slots (see assets/*/REQUIRED_HD_ASSETS.md):
//   galerie:parquet-albedo | galerie:parquet-normal | galerie:parquet-rough   (2048 px, tiling 0.88 m)
//   galerie:marble-albedo  | galerie:marble-normal  | galerie:marble-rough    (1024 px)
//   galerie:plaster-albedo | galerie:gilt-albedo | …                          (same pattern)
//   hero:louvre              the opening photograph (WebP + AVIF, 3840/2560/1600, portrait crop; --focus 0..1)
//   restore:liberty          the painting in "Restore a masterpiece" (3200 px WebP)
//   restore:liberty-2024     the post-2024 reproduction for the zoom view (WebP + AVIF, 4800/1600)
//   photo:<gallery>/<name>   a reference or preview photograph → 3840 px and 1600 px WebP
//   model:<name>             a GLB/glTF model → public/models/<name>.glb, meshopt-compressed
// Images need the free 'sharp' package (npm i -D sharp). KTX2 textures need the free KTX-Software
// 'toktx' tool on the PATH; without it the WebP is kept and KTX2 is skipped.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const [slot, file, ...rest] = process.argv.slice(2);
const opt = Object.fromEntries(rest.reduce((a, v, i, all) => (v.startsWith('--') ? [...a, [v.slice(2), all[i + 1]]] : a), []));
if (!slot || !file || !opt.source || !opt.license) {
  console.error('Usage: node scripts/import-assets.mjs <slot> <file> --source <url> --license <id> [--author <name>]'); process.exit(1);
}
if (!existsSync(file)) { console.error(`No such file: ${file}`); process.exit(1); }
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');   // works on Windows and Linux
const rel = p => relative(root, p).split('\\').join('/');
const outs = [];
const [kind, name] = slot.split(':');

async function webp(input, output, width) {
  let sharp; try { sharp = (await import('sharp')).default; } catch { console.error('Install the free image tool first: npm i -D sharp'); process.exit(1); }
  mkdirSync(dirname(output), { recursive: true });
  await sharp(input).rotate().resize({ width, withoutEnlargement: true }).toColorspace('srgb').webp({ quality: 88 }).toFile(output);
  outs.push(rel(output));
}
// Responsive WebP and AVIF variants; with crop = [aspect, focusX] a centred-on-focus crop is cut first.
async function variants(input, base, widths, crop) {
  let sharp; try { sharp = (await import('sharp')).default; } catch { console.error('Install the free image tool first: npm i -D sharp'); process.exit(1); }
  mkdirSync(dirname(base), { recursive: true });
  let img = sharp(input).rotate().toColorspace('srgb');
  if (crop) {
    const { width: W, height: H } = await sharp(input).metadata();
    const [aspect, fx] = crop, w = Math.min(W, Math.round(H * aspect));
    img = img.extract({ left: Math.max(0, Math.min(W - w, Math.round(W * fx - w / 2))), top: 0, width: w, height: H });
  }
  const buf = await img.toBuffer();
  for (const width of widths) for (const [ext, enc] of [['webp', s => s.webp({ quality: 84 })], ['avif', s => s.avif({ quality: 55 })]]) {
    const out = `${base}-${width}.${ext}`; await enc(sharp(buf).resize({ width, withoutEnlargement: true })).toFile(out); outs.push(rel(out));
  }
}
function ktx2(input) {
  try { execFileSync('toktx', ['--version'], { stdio: 'ignore', shell: process.platform === 'win32' }); } catch { console.log('toktx not found: KTX2 skipped (WebP kept).'); return; }
  const out = input.replace(/\.webp$/, '.ktx2'); execFileSync('toktx', ['--t2', '--encode', 'uastc', '--genmipmap', out, input]); outs.push(rel(out));
}

if (kind === 'galerie') {
  const size = name.startsWith('parquet') ? 2048 : 1024;
  const out = `${root}/public/images/galerie/tex/${name}.webp`; await webp(file, out, size); ktx2(out);
} else if (kind === 'hero' && name === 'louvre') {
  // The opening photograph: landscape variants, and a portrait crop that keeps the pyramid's tip (--focus, 0..1).
  const fx = Number(opt.focus ?? 0.5);
  await variants(file, `${root}/public/images/hero/louvre`, [3840, 2560, 1600]);
  await variants(file, `${root}/public/images/hero/louvre-portrait`, [1440, 900], [9 / 16, fx]);
} else if (kind === 'restore' && name === 'liberty-2024') {
  // The reproduction after the 2024 restoration, for the zoom view: a 1600 px preview and a 4800 px zoom.
  await variants(file, `${root}/public/images/restore/liberty-2024`, [4800, 1600]);
} else if (kind === 'restore') {
  // The painting for "Restore a masterpiece": public/images/restore/<name>.webp, up to 3200 px wide.
  await webp(file, `${root}/public/images/restore/${name}.webp`, 3200);
} else if (kind === 'photo') {
  const base = `${root}/public/images/hd/${name}`; await webp(file, `${base}.webp`, 3840); await webp(file, `${base}-1600.webp`, 1600);
} else if (kind === 'model') {
  const out = `${root}/public/models/${name}.glb`; execFileSync('node', [`${root}/scripts/optimize-glb.mjs`, file, out], { stdio: 'inherit' }); outs.push(rel(out));
} else { console.error(`Unknown slot kind: ${kind}`); process.exit(1); }

const credits = `${root}/assets/ASSET_CREDITS.json`;
const list = existsSync(credits) ? JSON.parse(readFileSync(credits, 'utf8')) : [];
list.push({ slot, files: outs, source: opt.source, license: opt.license, author: opt.author ?? null, imported: new Date().toISOString().slice(0, 10) });
writeFileSync(credits, JSON.stringify(list, null, 2) + '\n');
console.log('Imported', slot, '→', outs.join(', '));

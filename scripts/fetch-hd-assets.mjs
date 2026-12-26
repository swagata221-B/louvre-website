// Download the high-definition assets listed in assets/hd-assets.json and import each into its slot.
// Works on Windows, macOS and Linux (Node 20+). Nothing is overwritten unless its licence is acceptable.
//
//   node scripts/fetch-hd-assets.mjs                 list what would be fetched (dry run)
//   node scripts/fetch-hd-assets.mjs --go            download and import every automatic item
//   node scripts/fetch-hd-assets.mjs --go --only galerie-parquet,restore-liberty
//
// Downloads go to assets/downloads/ (ignored by Git). Licences are read from the provider:
// Poly Haven is CC0; for Wikimedia Commons the script reads the file's licence and author and
// refuses non-commercial (NC) and no-derivatives (ND) terms. Manual items are printed with instructions.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), go = args.includes('--go');
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;
const UA = 'LouvreBeyondTheFrame/1.0 (student project; https://github.com/swagata221-B/louvre-website)';
const { items } = JSON.parse(readFileSync(join(root, 'assets', 'hd-assets.json'), 'utf8'));
const dl = join(root, 'assets', 'downloads'); mkdirSync(dl, { recursive: true });

const getJson = async url => { const r = await fetch(url, { headers: { 'User-Agent': UA } }); if (!r.ok) throw new Error(`${r.status} ${url}`); return r.json(); };
async function save(url, file) {
  if (existsSync(file)) { console.log('  already downloaded', file); return file; }
  const r = await fetch(url, { headers: { 'User-Agent': UA } }); if (!r.ok) throw new Error(`${r.status} ${url}`);
  writeFileSync(file, Buffer.from(await r.arrayBuffer())); console.log('  saved', file); return file;
}
const strip = html => (html ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const acceptable = lic => !/\bNC\b|\bND\b|non-?commercial|no ?deriv/i.test(lic) && /CC0|public domain|\bPD\b|CC BY|CC-BY|Attribution/i.test(lic);
const importSlot = (slot, file, source, license, author) => {
  const a = ['scripts/import-assets.mjs', slot, file, '--source', source, '--license', license]; if (author) a.push('--author', author);
  execFileSync(process.execPath, a, { cwd: root, stdio: 'inherit' });
};

let failed = 0;
for (const it of items) {
  if (only && !only.includes(it.id)) continue;
  console.log(`\n[${it.id}] ${it.gallery} · priority ${it.priority} · ${it.status}`);
  try {
    if (it.provider === 'manual') { console.log('  manual:', it.instructions, '\n  page:', it.page); continue; }
    if (it.provider === 'polyhaven') {
      const files = await getJson(`https://api.polyhaven.com/files/${encodeURIComponent(it.asset)}`);
      const keys = Object.keys(files);
      for (const [map, slot] of Object.entries(it.maps)) {
        const key = keys.find(k => k.toLowerCase() === map.toLowerCase());
        const entry = key && files[key]?.[it.resolution];
        const pick = entry && (entry.png ?? entry.jpg ?? entry.exr);
        if (!pick) { console.log(`  no ${map} map at ${it.resolution}; available: ${keys.join(', ')}`); failed++; continue; }
        console.log(`  ${map} → ${slot}  ${pick.url}`);
        if (!go) continue;
        const f = await save(pick.url, join(dl, `${it.asset}_${map}_${it.resolution}${pick.url.slice(pick.url.lastIndexOf('.'))}`));
        importSlot(slot, f, it.page ?? `https://polyhaven.com/a/${it.asset}`, 'CC0', 'Poly Haven');
      }
      continue;
    }
    if (it.provider === 'commons') {
      const q = `https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=${it.width ?? 3840}&titles=${encodeURIComponent('File:' + it.file)}`;
      const page = Object.values((await getJson(q)).query.pages)[0];
      const info = page?.imageinfo?.[0]; if (!info) { console.log('  not found on Commons:', it.file); failed++; continue; }
      const meta = info.extmetadata ?? {}, lic = strip(meta.LicenseShortName?.value) || strip(meta.UsageTerms?.value) || 'unknown';
      const author = strip(meta.Artist?.value).slice(0, 120);
      console.log(`  ${info.width} × ${info.height} · licence: ${lic} · author: ${author || 'not given'}\n  ${info.descriptionurl}`);
      if (!acceptable(lic)) { console.log('  REFUSED: this licence is not suitable for the entry. Choose another file.'); failed++; continue; }
      if (!go) continue;
      // Keep originals as master assets: the full file unless the item asks for a smaller width.
      const url = info.thumburl && info.width > (it.width ?? 3840) + 1 ? info.thumburl : info.url;
      const f = await save(url, join(dl, it.file.replace(/[^\w.-]+/g, '_')));
      importSlot(it.slot, f, info.descriptionurl, lic, author);
    }
  } catch (e) { console.log('  failed:', e.message); failed++; }
}
console.log(go ? `\nDone${failed ? ` with ${failed} problem(s) above` : ''}. Credits: assets/ASSET_CREDITS.json` : '\nDry run. Add --go to download and import.');
process.exitCode = failed ? 1 : 0;

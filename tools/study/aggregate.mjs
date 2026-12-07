#!/usr/bin/env node
// Aggregate exported learning-study CSV files (one per participant) into a summary.
// usage: node tools/study/aggregate.mjs results/*.csv > summary.md
// Reports descriptive statistics only. A small convenience sample cannot prove that
// the experience caused learning; report it as a pilot.
import fs from 'node:fs';

const files = process.argv.slice(2);
if (!files.length) { console.error('usage: node tools/study/aggregate.mjs <csv files…>'); process.exit(1); }
const parse = line => { const out = []; let cur = ''; let q = false; for (let i = 0; i < line.length; i++) { const c = line[i]; if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; } else if (c === '"') q = true; else if (c === ',') { out.push(cur); cur = ''; } else cur += c; } out.push(cur); return out; };
const rows = new Map(); const rejected = [];
for (const f of files) {
  const lines = fs.readFileSync(f, 'utf8').trim().split(/\r?\n/);
  if (lines.length < 2) { rejected.push(`${f}: empty`); continue; }
  const head = parse(lines[0]);
  for (const line of lines.slice(1)) {
    const v = parse(line); const r = Object.fromEntries(head.map((h, i) => [h, v[i]]));
    const pre = Number(r.pre_correct), post = Number(r.post_correct), n = Number(r.question_count);
    if (!r.participant_code || !Number.isFinite(pre) || !Number.isFinite(post) || !n) { rejected.push(`${f}: malformed row`); continue; }
    if (rows.has(r.participant_code)) { rejected.push(`${f}: duplicate code ${r.participant_code.slice(0, 8)}…`); continue; }
    rows.set(r.participant_code, { code: r.participant_code, pre, post, n, mission: r.mission_observed === 'true' });
  }
}
const all = [...rows.values()];
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
const sd = a => { if (a.length < 2) return NaN; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
const median = a => { const b = [...a].sort((x, y) => x - y); const k = Math.floor(b.length / 2); return b.length % 2 ? b[k] : (b[k - 1] + b[k]) / 2; };
const fmt = x => Number.isFinite(x) ? x.toFixed(2) : 'n/a';
const n = all[0]?.n ?? 6;
const pre = all.map(r => r.pre), post = all.map(r => r.post), gain = all.map(r => r.post - r.pre);
const withMission = all.filter(r => r.mission);
console.log(`# Learning study — pilot summary\n\nGenerated ${new Date().toISOString()} from ${files.length} file(s).\n`);
console.log(`- Participants with a complete pre- and post-test: **${all.length}**`);
console.log(`- Rows rejected: ${rejected.length}${rejected.length ? ' (' + rejected.join('; ') + ')' : ''}`);
console.log(`- Post-test unlocked by a finished mission (mission_observed): ${withMission.length} of ${all.length}\n`);
if (!all.length) process.exit(0);
console.log('| Measure (out of ' + n + ') | Mean | SD | Median | Min | Max |\n|---|---|---|---|---|---|');
for (const [label, a] of [['Pre-test', pre], ['Post-test', post], ['Gain (post − pre)', gain]]) console.log(`| ${label} | ${fmt(mean(a))} | ${fmt(sd(a))} | ${fmt(median(a))} | ${Math.min(...a)} | ${Math.max(...a)} |`);
const improved = gain.filter(g => g > 0).length, same = gain.filter(g => g === 0).length, worse = gain.filter(g => g < 0).length;
console.log(`\nMean gain: ${fmt(mean(gain) / n * 100)} percentage points. Improved ${improved}, unchanged ${same}, lower ${worse}.`);
if (all.length >= 2 && Number.isFinite(sd(gain)) && sd(gain) > 0) {
  const t = mean(gain) / (sd(gain) / Math.sqrt(all.length));
  console.log(`Paired t statistic (descriptive only): t(${all.length - 1}) = ${fmt(t)}. With a small volunteer sample, report this as exploratory.`);
}
console.log('\nIndividual results (anonymised):\n\n| Participant | Pre | Post | Gain |\n|---|---|---|---|');
all.forEach((r, i) => console.log(`| P${String(i + 1).padStart(2, '0')} | ${r.pre} | ${r.post} | ${r.post - r.pre} |`));
console.log('\nThis summary uses a single-group pre/post design without a control group. It shows change in scores, not that the website or game caused it.');

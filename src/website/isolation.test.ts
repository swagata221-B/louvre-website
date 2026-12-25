import { describe, expect, it } from 'vitest';

// The cinematic website must stay independent of the Louvre Guardian game:
// it may import only its own modules, the shared heritage modules and React (plus three.js, see below).
const sources = import.meta.glob(['../website/**/*.{ts,tsx}', '../heritage/**/*.{ts,tsx}', '!../**/*.test.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
// three.js is allowed only in the website's 3D scene files (room3dScene.ts for Room 711,
// galerieScene.ts for the Grande Galerie), and those may only be loaded with a dynamic import,
// so the site's first load never includes three.js.
const THREE_HOMES = ['room3dScene.ts', 'galerieScene.ts', 'palaceScene.ts'];
const FORBIDDEN = [/from ['"][./]*\/(louvre|app|engine|world|ui|cinematic|domain|data)\//, /from ['"]\.\.\/(louvre|app|engine|world|ui|cinematic|domain|data)\//, /@supabase/];

describe('website isolation', () => {
  it('has source files to check', () => { expect(Object.keys(sources).length).toBeGreaterThan(5); });
  for (const [file, code] of Object.entries(sources)) {
    it(`${file} imports nothing from the game`, () => {
      const imports = code.split('\n').filter(l => /^\s*import\s/.test(l) || /from\s+['"]/.test(l));
      for (const line of imports) for (const rule of FORBIDDEN) expect(line, `${file}: ${line}`).not.toMatch(rule);
      if (!THREE_HOMES.some(h => file.endsWith(h))) for (const line of imports) expect(line, `${file}: ${line}`).not.toMatch(/from ['"]three/);
      for (const line of imports) expect(line, `${file} must load the 3D scenes lazily`).not.toMatch(/from ['"]\.\/(room3dScene|galerieScene|palaceScene)['"]/);
    });
  }
});

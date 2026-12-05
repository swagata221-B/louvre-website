import { describe, expect, it } from 'vitest';

// The cinematic website must stay independent of the Louvre Guardian game:
// it may import only its own modules, the shared heritage modules and React.
const sources = import.meta.glob(['../website/**/*.{ts,tsx}', '../heritage/**/*.{ts,tsx}', '!../**/*.test.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const FORBIDDEN = [/from ['"]three/, /from ['"][./]*\/(louvre|app|engine|world|ui|cinematic|domain|data)\//, /from ['"]\.\.\/(louvre|app|engine|world|ui|cinematic|domain|data)\//, /@supabase/];

describe('website isolation', () => {
  it('has source files to check', () => { expect(Object.keys(sources).length).toBeGreaterThan(5); });
  for (const [file, code] of Object.entries(sources)) {
    it(`${file} imports nothing from the game`, () => {
      const imports = code.split('\n').filter(l => /^\s*import\s/.test(l) || /from\s+['"]/.test(l));
      for (const line of imports) for (const rule of FORBIDDEN) expect(line, `${file}: ${line}`).not.toMatch(rule);
    });
  }
});

import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * Recharts loads only when a chart is about to be drawn (components/charts/rechartsParts.ts
 * says why: it was ~150 KB of the stock page's first download on a slow phone). One static
 * `import { X } from 'recharts'` anywhere on a page quietly puts the whole library back on
 * that page's first download — nothing errors and every chart still draws — so this reads
 * the source. Pure and credential-free.
 */
const ROOT = join(__dirname, '..');
const DIRS = ['app', 'components', 'lib'];
const ALLOWED = new Set(['components/charts/rechartsParts.ts']);

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}

const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
/** A value import from recharts: `import { … } from 'recharts'`, not `import type`. */
const VALUE_IMPORT = /import\s+(?!type\b)[^;]*?from\s+['"]recharts['"]/;

test('no file but rechartsParts.ts imports Recharts directly', () => {
  const files = DIRS.flatMap((d) => walk(join(ROOT, d)));
  const offenders = files
    .map((f) => relative(ROOT, f).split('\\').join('/'))
    .filter((rel) => !ALLOWED.has(rel))
    .filter((rel) => VALUE_IMPORT.test(stripComments(readFileSync(join(ROOT, rel), 'utf8'))));
  expect(offenders).toEqual([]);
});

test('control: the check finds a direct import', () => {
  expect(VALUE_IMPORT.test("import {\n  Bar,\n  XAxis,\n} from 'recharts';")).toBe(true);
  expect(VALUE_IMPORT.test("import type { ResponsiveContainer } from 'recharts';")).toBe(false);
  expect(VALUE_IMPORT.test(readFileSync(join(ROOT, 'components/charts/rechartsParts.ts'), 'utf8'))).toBe(true);
});

test('the only Recharts module is loaded with import(), never statically', () => {
  const files = DIRS.flatMap((d) => walk(join(ROOT, d)));
  const staticUse = files
    .map((f) => relative(ROOT, f).split('\\').join('/'))
    .filter((rel) => /import\s+(?!type\b)[^;]*?from\s+['"][^'"]*rechartsParts['"]/.test(stripComments(readFileSync(join(ROOT, rel), 'utf8'))));
  expect(staticUse).toEqual([]);
});

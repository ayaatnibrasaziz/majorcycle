// Builds public/tag-boot.js from lib/tagBoot.ts — the head script that starts Meta's
// pixel and Google's tag before React has loaded. Why it exists: lib/tagBoot.ts.
//
// Run by `pnpm build` (before `next build`, so the root layout sees the file and
// emits its <script>), by `pnpm build:tag-boot`, and by CI before it starts `next dev`.
//
// Two checks on the OUTPUT, because a second build of the same code is a second
// product (CLAUDE.md 11d):
//   - SIZE: it sits in <head> on every page, so it must stay tiny (budget below);
//   - NO STRAY `process`: the pixel id is baked in by `define`; any other
//     `process.env.*` read would be `undefined` in a browser, and a bare `process`
//     would throw — the failure that blanked the offline report for four days.
import * as esbuild from 'esbuild';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const TAG_BOOT_BUDGET_BYTES = 12 * 1024;

/**
 * @param {{ outfile?: string, pixelId?: string }} [opts]
 *   `pixelId` overrides NEXT_PUBLIC_META_PIXEL_ID — the tests build with an invented
 *   id, since CI holds no real one and an empty id rightly switches the pixel off.
 */
export async function buildTagBoot(opts = {}) {
  const outfile = opts.outfile ?? path.join(webRoot, 'public', 'tag-boot.js');
  const pixelId = opts.pixelId ?? process.env.NEXT_PUBLIC_META_PIXEL_ID ?? '';
  await esbuild.build({
    absWorkingDir: webRoot,
    entryPoints: ['lib/tagBoot.ts'],
    outfile,
    bundle: true,
    minify: true,
    format: 'iife',
    platform: 'browser',
    target: ['es2018'],
    tsconfig: 'tsconfig.json',
    define: {
      'process.env.NEXT_PUBLIC_META_PIXEL_ID': JSON.stringify(pixelId),
      'process.env.NODE_ENV': '"production"',
    },
    legalComments: 'none',
    logLevel: 'error',
  });
  const code = await fs.readFile(outfile, 'utf8');
  const size = Buffer.byteLength(code);
  if (size > TAG_BOOT_BUDGET_BYTES) {
    throw new Error(`tag-boot.js is ${size} bytes, over its ${TAG_BOOT_BUDGET_BYTES}-byte budget: ` +
      'something heavy was imported into lib/tagBoot.ts.');
  }
  if (/\bprocess\b/.test(code)) {
    throw new Error('tag-boot.js still reads `process` — it would be undefined (or throw) in a browser.');
  }
  return { outfile, size };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { size } = await buildTagBoot();
  console.log(`  tag-boot.js  ${(size / 1024).toFixed(1)} KB`);
}

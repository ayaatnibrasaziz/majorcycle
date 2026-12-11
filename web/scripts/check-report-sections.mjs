// CI guard: the downloadable report must contain every analytical section the
// live Stock Detail page shows. The two render differently (the detail page
// streams sections via Suspense; the report renders them all at once from
// baked-in data), so they keep separate JSX — and could silently drift. This
// script fails the build if they do, naming the offending section.
//
// It works by static text scan: for each file, find the section components it
// imports from @/components/stocks/* and which of those it actually renders
// (`<Name`). The report's rendered set must be a SUPERSET of the detail page's
// (minus chrome-only components that legitimately live on the page alone).

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const PAGE = path.join(webRoot, 'app', '(app)', 'stocks', '[market]', '[ticker]', 'page.tsx');
const REPORT = path.join(webRoot, 'components', 'stocks', 'ReportDocument.tsx');

// Components that belong only to the live page chrome, never to the report.
//
// PremiumLockCard is the free-tier placeholder shown in place of a locked section
// (F3 Step 10). It is chrome, not analysis: the report is premium in its entirety —
// both the page and the download refuse an unentitled viewer before any data is
// built — so a lock can never appear inside one.
// PremiumLockInlineCta is the same argument in miniature: an inline "see what's
// included" button inside the free-tier daily-limit panel. It replaced a link to the
// public /pricing page, which dropped a signed-in reader out of the app shell.
//
// PriceHistoryProvider carries the price history to the charts below it (2026-09-26);
// it draws nothing of its own.
//
// CountStockForStartHere (2026-12-04) draws nothing: it counts a free reader's page
// visit toward the Browse "start here" card (lib/startHere.ts). A report has no reader
// to count.
//
// ScreenableStockProvider (2026-12-06) draws nothing: it tells the page's lock windows
// which stock to name in the "try it free first" offer (lib/freeScreenOffer.ts). A
// report is only ever built for an entitled reader, so it has no lock to offer from.
// StockTabs (simplify plan, Stage 5) is the page's tabs WITH its page-only parts — the
// Download button, the phone top bar, the lock pop-up. What it renders that the report
// also renders (the tabs themselves, Methodology) is counted through PAGE_EXPANDS below,
// so the report is held to having the page's tabs (owner, 12 Dec 2026).
const PAGE_ONLY = new Set([
  'StockTabs',
  'PremiumLockCard',
  'PremiumLockInlineCta',
  'PriceHistoryProvider',
  'CountStockForStartHere',
  'ScreenableStockProvider',
]);

// The page renders four charts through wrappers that hand them the price history as it
// arrives (components/stocks/PriceHistory.tsx); the report renders the charts directly.
// An EXPLICIT map rather than a "Live" prefix rule, so a new wrapper cannot pass by its
// name alone — and each wrapper is checked below to really render the section it
// stands for, or an alias could hide a missing chart.
const PAGE_ALIASES = {
  LivePriceChart: 'PriceChart',
  LiveDrawdownOverlay: 'DrawdownOverlay',
  LiveRelativePerformance: 'RelativePerformance',
  LiveSmartMoneyActivity: 'SmartMoneyActivity',
};
const ALIAS_FILE = path.join(webRoot, 'components', 'stocks', 'PriceHistory.tsx');

/** Names imported from '@/components/stocks/...' in a source file. */
function importedStockComponents(src) {
  const names = new Set();
  const importRe = /import\s+\{([^}]+)\}\s+from\s+['"]@\/components\/stocks\/[^'"]+['"]/g;
  let m;
  while ((m = importRe.exec(src))) {
    for (const part of m[1].split(',')) {
      const name = part.trim().split(/\s+as\s+/).pop().trim();
      if (name) names.add(name);
    }
  }
  return names;
}

/**
 * Source with comments removed, so a DISABLED section cannot pass for a rendered one.
 *
 * Layer G audit, F-007: this guard tested whether `<Name` appeared anywhere in the file
 * and never stripped comments, so a JSX-commented `<DrawdownOverlay />` still counted
 * as rendered. Deleting a section was caught; commenting one out was not — and commenting
 * out is the likelier real slip (disable a section while debugging, forget to restore).
 * The offline report would have lost a section a paying customer downloads, with CI
 * green. Proven by breaking it both ways: deletion exited 1, comment-out exited 0.
 *
 * ⚠️ The identical defect was already fixed once in `e2e/public-chrome.spec.ts`, which
 * reads source with comments stripped because its first version failed on the very
 * sentence documenting the fix. The lesson lived in one guard and never reached this
 * one (CLAUDE.md 11c-iv).
 *
 * Line comments are stripped only when `//` OPENS the line. A mid-line `//` is far more
 * often a URL (`https://…`) than a comment, and butchering those would make this guard
 * wrong in a new way — a probe stricter than the rule it enforces (CLAUDE.md 11u).
 */
function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/^[ \t]*\/\/.*$/gm, ' ');
}

/** Of the imported stock components, those actually rendered (`<Name`). */
function renderedStockSections(file) {
  const raw = readFileSync(file, 'utf8');
  // Imports are read from the RAW source (a commented-out import is already invisible
  // to `<Name` matching); only the render test needs comments gone.
  const imported = importedStockComponents(raw);
  const src = stripComments(raw);
  const rendered = new Set();
  for (const name of imported) {
    if (new RegExp(`<${name}[\\s/>]`).test(src)) rendered.add(name);
  }
  return rendered;
}

const aliasSrc = stripComments(readFileSync(ALIAS_FILE, 'utf8'));
const brokenAliases = Object.entries(PAGE_ALIASES).filter(([wrapper, target]) => {
  const body = aliasSrc.match(new RegExp(`export function ${wrapper}\\b[\\s\\S]*?\\n}`));
  return !body || !new RegExp(`<${target}[\\s/>]`).test(body[0]);
});
if (brokenAliases.length) {
  console.error(
    'ALIAS: these page wrappers no longer render the section they stand for\n' +
      '       (components/stocks/PriceHistory.tsx):\n  - ' +
      brokenAliases.map(([w, t]) => `${w} → ${t}`).join('\n  - '),
  );
  process.exit(1);
}

// A page component that draws report-relevant components inside itself. Each is
// checked to really render what it is credited with, so the credit cannot outlive it.
const PAGE_EXPANDS = {
  StockTabs: ['StockTabPanels', 'MethodologyModal'],
};
const pageRendered = renderedStockSections(PAGE);
for (const [outer, inner] of Object.entries(PAGE_EXPANDS)) {
  if (!pageRendered.has(outer)) continue;
  const drawn = renderedStockSections(path.join(webRoot, 'components', 'stocks', `${outer}.tsx`));
  const lost = inner.filter((n) => !drawn.has(n));
  if (lost.length) {
    console.error(`EXPAND: ${outer} no longer renders ${lost.join(', ')} (PAGE_EXPANDS is stale)`);
    process.exit(1);
  }
  for (const n of inner) pageRendered.add(n);
}
const pageSections = new Set([...pageRendered].map((s) => PAGE_ALIASES[s] ?? s));
const reportSections = renderedStockSections(REPORT);

const missingFromReport = [...pageSections].filter(
  (s) => !PAGE_ONLY.has(s) && !reportSections.has(s),
);
const missingFromPage = [...reportSections].filter(
  (s) => !pageSections.has(s),
);

let failed = false;
if (missingFromReport.length) {
  failed = true;
  console.error(
    'DRIFT: these sections are on the Stock Detail page but NOT in the report\n' +
      '       (ReportDocument.tsx):\n  - ' +
      missingFromReport.join('\n  - '),
  );
}
if (missingFromPage.length) {
  failed = true;
  console.error(
    'DRIFT: these sections are in the report but NOT on the Stock Detail page\n' +
      '       (page.tsx) — remove them or add to PAGE_ONLY:\n  - ' +
      missingFromPage.join('\n  - '),
  );
}

if (failed) {
  console.error(
    '\nThe download report (components/stocks/ReportDocument.tsx) is out of sync\n' +
      'with the live Stock Detail page. Add/remove the section in both, then re-run.',
  );
  process.exit(1);
}

console.log(
  `report sections in sync (${reportSections.size} sections match the detail page)`,
);

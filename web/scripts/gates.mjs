#!/usr/bin/env node
/**
 * `pnpm gates` — run every automated check, in order, and say what it ran.
 *
 * ── Why this exists ────────────────────────────────────────────────────────
 * Audit finding **F-016**. Layer 2 of the Layer G audit reported a complete
 * sweep of "everything automated" and had silently skipped TWO whole gates:
 * `ruff` and the `_engine` drift check. Six lint errors then sat in the branch
 * for a day and CI failed on the first push.
 *
 * The cause was structural rather than careless. Every JavaScript gate had a
 * `pnpm` script, so that set was enumerable from `package.json`; the Python
 * gates and the drift check existed ONLY as steps inside
 * `.github/workflows/ci.yml`, so no local command could run them and no local
 * list could be complete. **A gate absent from the list is a gate nobody runs**,
 * and nothing goes red, because nothing looked.
 *
 * ── The part that matters: this list polices itself ────────────────────────
 * A hand-maintained list of gates would rot the same way, one CI step at a
 * time. So before running anything, this script reads `ci.yml` and asserts that
 * **every command CI runs is accounted for here** — either as a gate, or as an
 * explicit non-gate with a reason. Add a step to CI and forget this file, and
 * `pnpm gates` fails telling you so. That is the difference between a list and
 * a promise to remember (CLAUDE.md 11o).
 *
 * Three checks deliberately CANNOT run here: `check:page-weight`, `check:csp`
 * and `lighthouse` each need a production server on :3200 and a real session.
 * They are printed as NOT RUN, with the reason and the command — because the
 * whole lesson above is that a check omitted in silence is the dangerous kind.
 *
 * Usage:  pnpm gates            every gate, e2e included (slow — ~15 min)
 *         pnpm gates --no-e2e   skip the Playwright suite, and say so
 */
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const WEB = resolve(import.meta.dirname, '..');
const ROOT = resolve(WEB, '..');
const skipE2e = process.argv.includes('--no-e2e');

/* ── the gates ───────────────────────────────────────────────────────────── */

const PY = process.platform === 'win32' ? 'python' : 'python3';

/** Ordered cheapest-first, so a typo fails in seconds rather than after the
 *  build. `covers` lists the ci.yml commands this gate accounts for. */
const GATES = [
  { name: 'typecheck',            cmd: 'pnpm typecheck',                  cwd: WEB,  covers: ['pnpm typecheck'] },
  { name: 'lint',                 cmd: 'pnpm lint',                       cwd: WEB,  covers: ['pnpm lint'] },
  { name: 'ruff (analytics)',     cmd: `${PY} -m ruff check analytics/`,  cwd: ROOT, covers: ['python -m ruff check analytics/'] },
  { name: 'ruff (web python)',    cmd: `${PY} -m ruff check _engine/ api/`, cwd: WEB, covers: ['python -m ruff check _engine/ api/'] },
  { name: 'mypy (analytics)',     cmd: `${PY} -m mypy analytics/ --ignore-missing-imports --explicit-package-bases`, cwd: ROOT, covers: ['python -m mypy analytics/ --ignore-missing-imports --explicit-package-bases'] },
  { name: 'mypy (web python)',    cmd: `${PY} -m mypy _engine/ api/ --ignore-missing-imports --explicit-package-bases`, cwd: WEB, covers: ['python -m mypy _engine/ api/ --ignore-missing-imports --explicit-package-bases'] },
  { name: 'pytest',               cmd: `${PY} -m pytest analytics/ -q`,   cwd: ROOT, covers: ['python -m pytest analytics/ -v'] },
  { name: 'check:engine-drift',   cmd: 'pnpm check:engine-drift',         cwd: WEB,  covers: ['pnpm check:engine-drift'] },
  { name: 'check:report-sections',cmd: 'pnpm check:report-sections',      cwd: WEB,  covers: ['pnpm check:report-sections'] },
  { name: 'check:entitlement-gates', cmd: 'pnpm check:entitlement-gates', cwd: WEB,  covers: ['pnpm check:entitlement-gates'] },
  { name: 'check:data-integrity', cmd: 'pnpm check:data-integrity',       cwd: WEB,  covers: ['pnpm check:data-integrity'] },
  { name: 'check:seo',            cmd: 'pnpm check:seo',                  cwd: WEB,  covers: ['pnpm check:seo'] },
  { name: 'check:tier-palette',   cmd: 'pnpm check:tier-palette',         cwd: WEB,  covers: ['pnpm check:tier-palette'] },
  { name: 'build',                cmd: 'pnpm build',                      cwd: WEB,  covers: ['pnpm build', 'pnpm build:report-bundle', 'pnpm build:tag-boot'] },
  { name: 'check:render-modes',   cmd: 'pnpm check:render-modes',         cwd: WEB,  covers: ['pnpm check:render-modes'] },
  { name: 'e2e',                  cmd: 'pnpm e2e',                        cwd: WEB,  covers: ['pnpm e2e', 'pnpm exec playwright test'], slow: true },
];

/** In ci.yml but not a gate — setup, not verification. Each needs a reason,
 *  so "not a gate" stays a judgement someone made rather than an oversight. */
const NOT_GATES = {
  'pnpm install --frozen-lockfile': 'installs dependencies',
  'pnpm exec playwright install chromium': 'installs the browser',
  'pnpm exec playwright merge-reports': 'merges the CI shards into one count — a report, not a check',
  // ⚠️ These four were INVISIBLE to the self-check below until 2026-09-25: it only
  // recognised `pnpm …` and `python -m …` lines, so a CI step written as
  // `node scripts/…` could be added or removed without this file noticing — and one
  // of them is the check that proves the merged E2E count (11i). Each is named now.
  'node scripts/e2e-shard.mjs': 'splits the E2E suite across the CI runners — setup',
  'node scripts/e2e-merge-check.mjs':
    'proves every CI shard reported and the merged count equals the listed count — needs ' +
    'the ten shards, so CI only; a local `pnpm e2e` is one run and prints its own count',
  'node scripts/e2e-timings.mjs': 'refreshes the shard durations — a report, not a check',
  'node scripts/e2e-pick-latest.mjs':
    "takes each CI shard's report from its latest attempt, so a re-run merges the " +
    're-run — CI only (its logic is driven by e2e/e2e-pick-latest.spec.ts, which IS a gate)',
  'python scripts/e2e-sanitize-blob.py':
    "strips every secret from CI's PUBLIC test reports and blocks the upload if any is " +
    'left — CI only, because a local report never leaves this machine (its logic is ' +
    'tested by analytics/tests/test_e2e_sanitize_blob.py, which IS a gate)',
};

/**
 * Real gates that cannot run from a bare checkout, named rather than omitted.
 *
 * ⚠️ **AUDIT 5A-153, 2026-09-05 — two of these three now run on every push**,
 * in the `server-gates` job, which builds and starts :3200 for them. Until that
 * day they ran NOWHERE automatically: not in any workflow, and this file printed
 * NOT RUN unconditionally — even with a production server actually up on :3200,
 * which is a claim about the world that was simply false. They ran when somebody
 * remembered, and F-016 is the standing record of what that is worth.
 *
 * The line still prints, because the local story has not changed: `pnpm gates`
 * from a bare checkout still cannot run them, and saying "NOT RUN" is the whole
 * point of this block. What changed is the second half of each sentence — where
 * they DO run — so nobody reads the row as "nothing checks this".
 */
const NEEDS_A_SERVER = [
  ['pnpm check:page-weight', 'needs a production server on :3200 — runs in CI (server-gates)'],
  ['pnpm check:csp', 'needs a production server on :3200 and a real session — runs in CI (server-gates)'],
  [
    'pnpm lighthouse',
    'needs a production server on :3200; median of 3, ~10 min — MANUAL ONLY, ' +
      'deliberately: the same page has scored 85, 81, 76, 63 and 62 here',
  ],
];

/**
 * Real checks that run in NO workflow, by the owner's decision rather than by
 * omission (Layer H4, decision 4: cross-browser is "local, on demand — NOT in
 * CI, so a push is not slowed"). Printed every time, because a suite that exists
 * and runs nowhere is F-016 exactly — the NOT RUN line is what stops it reading
 * as covered.
 */
const LOCAL_ONLY = [
  [
    'pnpm e2e:browsers',
    'the whole suite in Chromium + Firefox + WebKit, ~3.5 h — LOCAL ONLY by owner ' +
      'decision (Layer H4); run it before a release, not on every push. It runs the three ' +
      'keyboard-walk specs one test at a time (only one page in a browser can hold focus) ' +
      'and everything else in parallel — measured 61m/76m/89m per engine (H5)',
  ],
];

/* ── the self-check: is this list still complete? ─────────────────────────── */

function ciCommands() {
  const yml = readFileSync(resolve(ROOT, '.github/workflows/ci.yml'), 'utf8');
  const found = new Set();
  for (let line of yml.split(/\r?\n/)) {
    line = line.trim();
    if (line.startsWith('#')) continue;
    // `- run: x` (a one-line step) as well as `run: x`: the first form was invisible
    // to this check until 2026-09-25, whatever command it ran.
    line = line.replace(/^(?:-\s+)?run:\s*/, '').replace(/^\(cd web && /, '').replace(/\)$/, '');
    // `pnpm exec playwright <verb>` is matched on its verb alone: CI passes shard and
    // reporter flags that vary by job, and the verb is what this list accounts for.
    const pw = line.match(/^(pnpm exec playwright (?:test|merge-reports))\b/);
    if (pw) {
      found.add(pw[1]);
      continue;
    }
    const m = line.match(/^(pnpm [\w:.-]+(?: --frozen-lockfile| chromium)?|python -m .+)$/);
    if (m) found.add(m[1].trim());
    // A repo script run directly, matched on the script alone (its arguments vary).
    const script = line.match(/^((?:node|python) scripts\/[\w.-]+)/);
    if (script) found.add(script[1]);
  }
  return found;
}

/* ⚠️ `NEEDS_A_SERVER` is part of the accounting, not an exception to it. Its
   commands appear in ci.yml now, so leaving them out would make the self-check
   below refuse to run — and the fix a hurried person would reach for is deleting
   the self-check. They are covered here and printed as NOT RUN below, which is
   the honest pair: accounted for, and not executed by this command. */
const covered = new Set([
  ...GATES.flatMap((g) => g.covers),
  ...Object.keys(NOT_GATES),
  ...NEEDS_A_SERVER.map(([cmd]) => cmd),
]);
const missing = [...ciCommands()].filter((c) => !covered.has(c));
if (missing.length) {
  console.error('pnpm gates — this list is OUT OF DATE.\n');
  console.error('CI runs commands that are not accounted for here:');
  for (const m of missing) console.error(`   ${m}`);
  console.error(
    '\nAdd each to GATES (if it verifies something) or to NOT_GATES with a reason.\n' +
      'A gate absent from the list is a gate nobody runs — that is finding F-016.',
  );
  process.exit(1);
}

/* ── run ─────────────────────────────────────────────────────────────────── */

const planned = GATES.filter((g) => !(skipE2e && g.name === 'e2e'));
console.log(
  `pnpm gates — ${planned.length} gate(s); all but e2e at once, e2e last and only if they all pass\n`,
);

const results = [];
let failedAt = null;
let failureLog = null;
let artifactHint = null;

/* ── keeping a failure diagnosable ───────────────────────────────────────────
 *
 * ⚠️ **A FAILING GATE ONCE BECAME UNDIAGNOSABLE, and it is the reason this code
 * exists (2026-08-31).** A `pnpm gates` run failed at `e2e`; two later runs and CI
 * were green; and the failing test could never be named, because the evidence had
 * been thrown away at the moment it was produced. Three separate things went wrong
 * and ANY ONE of them alone loses the diagnosis:
 *
 *   1. Nothing was written to disk. The only copy of the output was in a terminal.
 *   2. The order was `stdout` then `stderr`. For Playwright, the failure summary is
 *      at the END of stdout and stderr is a wall of dev-server noise — so the one
 *      thing you need was buried hundreds of lines above the last thing printed.
 *   3. The reader had piped the command through `tail`, which kept the noise and
 *      discarded the summary. (It also returned `tail`'s exit status, so a FAILED
 *      run reported success — a separate lesson, CLAUDE.md 11z's footnote.)
 *
 * So: **the full output always goes to a file**, and the excerpt printed to the
 * terminal is the part that names the failure, printed LAST. A gate that fails
 * without saying what failed is a gate you cannot act on — and the one thing worse
 * than a red run is a red run you have to reproduce before you can read it.
 */
const FAILURE_LOG = resolve(WEB, 'gates-failure.log');

/** Everything the gate emitted, verbatim, so nothing depends on scrollback. */
function writeFailureLog(gate, r) {
  const parts = [
    `# pnpm gates — ${gate.name} FAILED (exit ${r.status})`,
    `# command: ${gate.cmd}`,
    `# cwd:     ${gate.cwd}`,
    `# when:    ${new Date().toISOString()}`,
    '',
    '───── stdout ─────',
    r.stdout || '(empty)',
    '',
    '───── stderr ─────',
    r.stderr || '(empty)',
  ];
  try {
    writeFileSync(FAILURE_LOG, parts.join('\n'), 'utf8');
    return FAILURE_LOG;
  } catch {
    // Never let a logging problem mask the failure being logged.
    return null;
  }
}

/**
 * Is this failure the BUILD ARTIFACT rather than the code?
 *
 * ⚠️ **This is a real defect that cost a whole diagnosis on 2026-08-31**, and it is
 * invisible unless you know it exists. `pnpm gates` failed at `typecheck` with:
 *
 *     .next-dev/dev/types/routes.d.ts(118,1): error TS1160: Unterminated template literal.
 *
 * Nobody wrote that file. Next generates it, and `next-env.d.ts` — also generated, also
 * gitignored — pulls it in with a bare `import "./.next-dev/dev/types/routes.d.ts"`. **An
 * import bypasses `exclude` entirely**, which is why `tsconfig.json` lists `.next-dev`
 * under `exclude` and that entry does nothing at all.
 *
 * How it gets corrupted: the e2e gate boots `next dev`, which writes that file and is then
 * killed abruptly by Playwright. `reuseExistingServer` is deliberately **false**, so every
 * Playwright run starts a fresh server — and on Windows a previous one can still be exiting.
 * Two servers writing one file interleave: the recovered copy had the same interface block
 * **twice** with a stray `({ id })` between them. Not truncation — concurrent writes.
 *
 * The result is a gate failing on a path that looks like it should be ignorable, in code no
 * human touched, with a green CI (which never has a `.next-dev` at all). **Proven by a clean
 * A/B: corrupt file present → 3 errors; moved aside → exit 0, same command, nothing else
 * changed.**
 *
 * So: when EVERY error names a generated dist directory, say so and give the one-line fix.
 * Deliberately does NOT delete anything by itself — the owner's standing rule is to ask
 * before deleting, and a tool that silently removes build output to make itself pass is the
 * wrong instinct anyway.
 *
 * ⚠️ **Only fires when ALL error lines are generated paths.** One real source error alongside
 * them means it is a code problem that happens to also touch generated types, and this notice
 * would send you the wrong way — the failure mode of a helpful hint is confident misdirection.
 */
const GENERATED_DIRS = ['.next-dev/', '.next-dev\\', '.next/', '.next\\'];

function generatedArtifactDiagnosis(r) {
  const body = `${r.stdout || ''}\n${r.stderr || ''}`;
  const errorLines = body
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => /error\s+TS\d+|error[: ]/i.test(l) && !/^\[ELIFECYCLE\]/.test(l));
  if (errorLines.length === 0) return null;
  const generated = errorLines.filter((l) => GENERATED_DIRS.some((d) => l.includes(d)));
  if (generated.length !== errorLines.length) return null;
  const dirs = [...new Set(generated.map((l) => (l.includes('.next-dev') ? '.next-dev' : '.next')))];
  return [
    '',
    '  ⚠️  EVERY error above is in a GENERATED file, not in your code.',
    `      Next writes ${dirs.join(' and ')} itself; \`next-env.d.ts\` imports the route types from`,
    '      there, and an import bypasses tsconfig\'s `exclude`. Two overlapping `next dev`',
    '      servers (the e2e gate starts one) can interleave their writes and leave it invalid.',
    '',
    `      Fix — it regenerates on the next dev/build, so removing it is safe:`,
    ...dirs.map((d) => `          rm -rf web/${d}/dev/types web/${d}/types`),
    '',
    '      Then re-run. If it comes back, two Next processes are running at once.',
  ].join('\n');
}

/**
 * The part a human needs, and nothing else.
 *
 * Prefers the tail of stdout, where every runner here puts its summary. stderr is
 * shown only when stdout is empty — a gate that crashed before printing anything —
 * because otherwise dev-server noise drowns the answer. The full text is in the log
 * file either way, so this is allowed to be lossy; what it must not do is be lossy
 * about the SUMMARY.
 */
function excerpt(r, lines = 40) {
  const out = (r.stdout || '').trimEnd();
  const err = (r.stderr || '').trimEnd();
  const body = out || err;
  if (!body) return '(the gate produced no output at all)';
  const all = body.split('\n');
  const tail = all.slice(-lines).join('\n');
  return all.length > lines ? `… ${all.length - lines} earlier lines are in the log file\n${tail}` : tail;
}

/**
 * Run one gate without blocking the others.
 *
 * The whole command as ONE string with `shell: true`. Splitting it into file + args
 * under a shell is what Node deprecates in DEP0190 (the args are concatenated, not
 * escaped) — and it would mangle the flags these gates pass.
 */
function runGate(gate) {
  return new Promise((done) => {
    const started = Date.now();
    const child = spawn(gate.cmd, { cwd: gate.cwd, shell: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    child.on('close', (status) => {
      const secs = ((Date.now() - started) / 1000).toFixed(1);
      done({ gate, r: { status, stdout, stderr }, ok: status === 0, secs });
    });
  });
}

/**
 * ⚠️ CONCURRENT, 2026-09-22. The gates are independent — TypeScript, ESLint, the
 * Python checks and the source guards read source; only `check:render-modes` needs
 * the build's output — so they run at the same time, and each line prints the moment
 * its gate finishes. Measured one-after-another they took ~255s, most of it `build`
 * (95s) and `lint` (92s) queued behind each other.
 *
 * `e2e` still runs ALONE and LAST: it is the one gate that needs the whole machine
 * (a dev server plus a browser per worker), and there is no point spending it on a
 * tree that fails a 2-second lint.
 *
 * Every non-e2e gate runs to completion even if another fails, so one run reports
 * EVERY failure rather than the first — a second failure found only after fixing the
 * first is a second round trip for nothing.
 */
const AFTER = { 'check:render-modes': 'build' };

function report(res) {
  results.push({ ...res.gate, ok: res.ok, secs: res.secs });
  console.log(`  ${res.gate.name.padEnd(26)} ${res.ok ? 'ok  ' : 'FAIL'}  ${res.secs}s`);
  return res;
}

const quick = planned.filter((g) => !g.slow && !AFTER[g.name]);
const outcomes = await Promise.all(
  quick.map(async (g) => {
    const res = report(await runGate(g));
    const dependants = planned.filter((d) => AFTER[d.name] === g.name);
    if (!res.ok) return [res];
    const after = await Promise.all(dependants.map(async (d) => report(await runGate(d))));
    return [res, ...after];
  }),
);
const settled = outcomes.flat();
// A dependant that never ran because its prerequisite failed is recorded as not run.
const failures = planned
  .map((g) => settled.find((s) => s.gate === g))
  .filter((s) => s && !s.ok);

if (!failures.length) {
  for (const g of planned.filter((x) => x.slow)) {
    const res = report(await runGate(g));
    if (!res.ok) failures.push(res);
  }
}

if (failures.length) {
  const first = failures[0];
  failedAt = first.gate;
  failureLog = writeFailureLog(first.gate, first.r);
  for (const f of failures) {
    console.log(`\n───── ${f.gate.name} failed (exit ${f.r.status}) ─────`);
    console.log(excerpt(f.r));
    const hint = generatedArtifactDiagnosis(f.r);
    if (hint) {
      artifactHint = hint;
      console.log(hint);
    }
  }
  if (failures.length > 1) {
    console.log(`\n(${failures.length} gates failed; the full output of ${first.gate.name} is in the log file)`);
  }
}

/* ── report ──────────────────────────────────────────────────────────────── */

console.log('');
const ran = results.length;
const passed = results.filter((r) => r.ok).length;

if (skipE2e) console.log('  SKIPPED  e2e — you passed --no-e2e');
for (const [cmd, why] of NEEDS_A_SERVER) console.log(`  NOT RUN  ${cmd} — ${why}`);
for (const [cmd, why] of LOCAL_ONLY) console.log(`  NOT RUN  ${cmd} — ${why}`);
if (failedAt) {
  for (const g of planned.filter((p) => !results.some((r) => r.name === p.name))) {
    console.log(`  NOT RUN  ${g.name} — skipped because ${failedAt.name} failed`);
  }
}

console.log('');
if (failedAt) {
  // The log path goes on the VERDICT line, not somewhere above it. The whole
  // failure mode this guards against is a reader who only ever sees the last line.
  console.error(
    `pnpm gates — FAILED at ${failedAt.name} (${passed} of ${ran} ran clean)` +
      (failureLog ? ` — full output: ${failureLog}` : ''),
  );
  // Repeated on the verdict line too: a reader who sees only the last lines must still
  // learn that the failure was a build artifact rather than their own code.
  if (artifactHint) console.error('  ⚠️  …and every error was in a GENERATED file — see the note above.');
  console.error('  ⚠️  do not pipe this command through `head`/`tail`: $? is the pipe’s last stage,');
  console.error('      so a FAILED run reports success. Redirect instead:  pnpm gates > gates.log 2>&1');
  process.exit(1);
}
console.log(`pnpm gates — ${passed} of ${planned.length} gates passed`);

// ⚠️ `@sentry/nextjs/config`, not `@sentry/nextjs`. The root export still works and
// prints a deprecation notice saying it stops working in v11 — and a warning in a
// build log is exactly the thing this project loses hours to when it goes stale
// (coding-standards §38). Fixed on arrival rather than left to be discovered by a
// major-version bump.
import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";
import { PROXY_FREE_SOURCES, pagePolicy } from "./lib/pagePolicy";

// ── Security headers (F0.5 finding F) ───────────────────────────────
// Vercel already sends HSTS. These four are flat strings that are the same on
// every response, so they belong here.
//
// ⚠️ **The Content-Security-Policy is mostly NOT here — it is sent by `proxy.ts`**,
// except on the proxy-free pages, where `headers()` below sends the same string
// (both from `lib/pagePolicy.ts`; owner, 2026-12-04, for speed in Asia). It
// stopped being one string on 2026-08-23: a route rendered per request now carries
// a per-request nonce and a prerendered one carries `'unsafe-inline'`, and only
// middleware knows which request it is looking at. `lib/csp.ts` builds both forms
// and explains why the split is a fact about this site rather than a compromise.
//
// The consequence to know: middleware does not run for `_next/static`, `_next/image`
// or image files (see the matcher at the foot of `proxy.ts`), so those responses
// carry these four headers and no CSP. That is correct rather than tolerated — a
// CSP governs the DOCUMENT that loads a subresource, not the subresource itself,
// and every document on this site goes through the middleware.
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

// ── Build output directory (live-check Session 2, finding C) ─────────────────
// `pnpm build` and the dev server used to share ONE `web/.next`, so a production
// build left behind would make `next dev` serve HTML 404s for routes that exist.
// That cost time twice, and the second time it made a PAYWALLED route (the report
// download) look like a broken gate — a false security signal produced during the
// very checks meant to find real ones. A note in the anti-pattern table wasn't
// enough; the directories are now simply separate.
//
// `next dev` sets NODE_ENV=development, `next build` sets production, so the split
// is automatic — nothing to remember and nothing to pass. `pnpm e2e` spawns its own
// `next dev`, so it lands in `.next-dev` too and can no longer be poisoned by a build.
// Vercel runs `next build` and reads `.next`, so deployment is unaffected.
// Both paths are gitignored (`.next*` — see .gitignore).
const distDir = process.env.NODE_ENV === 'development' ? '.next-dev' : '.next';

// ── Retired routes ───────────────────────────────────────────────────────────
// `/methodology` was a public page of its own until Layer G; its content is now
// the `#how-it-works` section of the landing page. It is in the sitemap Google
// has already fetched, and it was linked from the header, the footer and the
// landing hero, so it cannot simply 404.
//
// 308 rather than 307: permanent, and it tells a search engine to transfer the
// page's accumulated credit to the new address instead of holding both.
//
// ⚠️ The destination is a LITERAL. Never derive a redirect target from the
// request (a query parameter, a header) — that is an open redirect.
//
// ⚠️ Ordering is the thing to prove, not assume. This has to fire BEFORE
// `proxy.ts`, or a signed-out reader gets 307 → /login (the middleware bounces
// anything not in PUBLIC_PATHS, and /methodology has just been removed from that
// list). Measured on the wire by e2e/how-it-works.spec.ts, which asserts the
// status is 308 and that the fragment survives into the Location header — the
// fragment is the whole point, since without it the reader lands at the top of a
// long page with no idea what they were sent to see.
const retiredRoutes = [
  { source: '/methodology', destination: '/#how-it-works', permanent: true },
];

const nextConfig: NextConfig = {
  distDir,
  // ── Turbopack's dev filesystem cache, and why the E2E RUN switches it off ────
  // Measured 2026-09-16, sampling free disk every 20s through a full `pnpm gates`:
  // the e2e gate's dev server took this machine from **11.47 GB free to 0.00 GB in
  // eleven minutes**, then sat at zero — and the suite failed with `ENOSPC` three
  // runs in a row, each time scattering unrelated red across purge-cron,
  // universe-api and the responsive sweep. Those failures were pure collateral:
  // driven by hand on a healthy server, every one of those endpoints answers
  // correctly.
  //
  // The cache is worth having for a HUMAN — `pnpm dev` restarts warm. It is worth
  // nothing to the e2e run, which spawns a throwaway server, never reuses it
  // (`reuseExistingServer: false`), and is routinely handed a cleared `.next-dev`.
  // Measured with it off: **83 MB against ~11 GB**, same six routes, same statuses.
  //
  // ⚠️ So it is scoped to the test run rather than turned off globally. Switching
  // it off for everyone would quietly make the owner's own dev server slower to
  // start, to fix a problem they never see — paying for a machine's disk pressure
  // with a permanent tax on the person working here. `playwright.config.ts` sets
  // the variable; nothing else does.
  // unzipper 0.12 (pinned for GHSA-2756-j7rr-9464, pnpm-workspace.yaml) requires the
  // AWS S3 client inside a function exceljs never calls; without this alias Turbopack
  // fails the build on a package we do not install. See lib/stubs/empty.ts.
  turbopack: {
    resolveAlias: {
      '@aws-sdk/client-s3': './lib/stubs/empty.ts',
    },
  },

  experimental: {
    turbopackFileSystemCacheForDev: process.env.MC_E2E_NO_FS_CACHE !== '1',
    // ⚠️ OFF for every production build, and stated rather than left to Next's
    // default (ON since 16.3). Vercel restores `.next/cache` from the previous
    // deployment, and on 2026-09-25 the merge that added two Key Metrics colours
    // shipped with NEW page text and the OLD stylesheet: the build "compiled
    // successfully in 10.8s" from that cache and served a CSS file with neither
    // colour in it. Every check passed, because CI builds from a clean checkout and
    // never sees Vercel's cache — the owner found it by looking at the live page.
    // A slower build is the price of the site being the code (CLAUDE.md 11i, the
    // stale `.next-dev`, one environment further along).
    turbopackFileSystemCacheForBuild: false,
  },


  // ── Config review, Layer G, 2026-08-22 ─────────────────────────────────────
  // Three settings the roadmap flagged as "never consciously decided". Each is
  // now decided, and the two that stay at their defaults say so, because
  // "nobody chose this" and "we chose the default" look identical from outside
  // and this repo has been bitten four times by the difference (CLAUDE.md 11a).
  //
  // ⚠️ **1. `poweredByHeader: false`.** Next sends `X-Powered-By: Next.js` on
  // every response — verified on the wire, not assumed. It tells an attacker
  // which framework's advisories to read and buys us nothing.
  poweredByHeader: false,
  //
  // ⚠️ **2. No `images` block, deliberately.** Every image on the site is local
  // (`/logo.png`, the three `/learn` illustrations). Leaving `remotePatterns`
  // unset is not an omission — it is the setting that stops our own image
  // optimiser being used as an open proxy for arbitrary URLs. Adding a pattern
  // is a security decision, not a convenience one.
  //
  // ⚠️ **3. The CSP is ENFORCING, and it is built in `proxy.ts`.** It was
  // `Report-Only` until 2026-08-23. The flip was scoped by measuring 22 pages on
  // the production build: 186 violations, every single one `script-src-elem ::
  // inline` — Next's own hydration bootstraps — and zero for every other
  // directive. See `lib/csp.ts` for the two forms and `pnpm check:csp` for the
  // proof, which reads the headers and the rendered HTML off a real server rather
  // than trusting this file.
  // ⚠️ **THERE IS NO `compiler.define` SENTRY TREE-SHAKE HERE, AND THAT IS A
  // MEASURED RESULT RATHER THAN AN OVERSIGHT (H2, 2026-09-16).**
  //
  // Installing the SDK costs **+55 KB transferred on every page** — a controlled
  // A/B with the browser SDK swapped for a no-op and the build cache cleared
  // between arms (11i). That is worth attacking, because `check:page-weight` is a
  // RATCHET, tightened 1400 → 1250 → 1150 precisely so a real saving cannot be
  // handed back in silence (11w).
  //
  // Sentry documents `__SENTRY_DEBUG__` and `__SENTRY_TRACING__` as build-time
  // flags that drop its debug logging and its tracing code, and Next 16 exposes
  // `compiler.define`. Both were set to `false` and the whole thing rebuilt from a
  // cleared cache: **every page came back within 1 KB of the un-flagged build**
  // (ticker 1087 → 1086). They buy nothing here — the flags do not reach the
  // package, or v10 no longer honours them under Turbopack.
  //
  // So they are NOT left in place. Two lines that read as an optimisation, pass
  // every check and do nothing are this repo's own recurring defect (11ak), and
  // the next person to look would have believed the bundle was already trimmed.
  // The 55 KB is recorded as a cost instead — see `docs/layer-h-plan.md` §H2.
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // The Content-Security-Policy for the pages that skip `proxy.ts` and are served
      // straight from the CDN (lib/pagePolicy.ts says why). The proxy sends the SAME
      // string for every other page, built by the same function, and `pnpm check:csp`
      // reads both off the wire. Without this these pages would have no policy at all.
      ...PROXY_FREE_SOURCES.map(({ source, example }) => ({
        source,
        headers: [{ key: 'Content-Security-Policy', value: pagePolicy(example, null) }],
      })),
      // The committed fonts (globals.css). Their names carry a version (`-v1`), so a
      // new file gets a new URL and they can be cached forever — as the hashed
      // `/_next/static/media` copies `next/font` served were.
      {
        source: '/fonts/:file*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ];
  },
  async redirects() {
    return retiredRoutes;
  },
};

/**
 * ── Sentry (H2, 2026-09-16) ──────────────────────────────────────────────────
 *
 * `withSentryConfig` does two things at BUILD time, and neither touches the
 * runtime options — those are all in `lib/sentryOptions.ts`, deliberately, so the
 * question "what may leave this machine?" has exactly one answer (11c).
 *
 * 1. It wires the SDK into the bundler.
 * 2. It uploads SOURCE MAPS, if `SENTRY_AUTH_TOKEN` is set. Without them a
 *    production stack trace is a list of one-letter names in minified chunks —
 *    technically an error report, practically unreadable, which for an owner who
 *    cannot debug code is the same as no report at all.
 *
 * ⚠️ **`SENTRY_AUTH_TOKEN` is the one real secret in this feature**, and it is the
 * opposite of the DSN in every way: server-only, never `NEXT_PUBLIC_`, and it can
 * write to the Sentry project. Absent ⇒ the upload step is skipped and the build
 * still succeeds, which is the right failure: a missing token must never turn a
 * deploy red.
 *
 * ⚠️ `widenClientFileUpload` is OFF. It uploads maps for every chunk rather than
 * the pages', which is more thorough and also publishes more of our source to a
 * third party. Off is the narrower default; turn it on if a stack trace ever
 * arrives unresolvable.
 *
 * ⚠️ `deleteSourcemapsAfterUpload` keeps the `.map` files out of the DEPLOYED
 * output, so the maps end up in Sentry (where the owner needs them) and not on the
 * public web (where anyone would have them). Without it, installing error
 * monitoring would quietly publish this application's source — a privacy and
 * competitive exposure with no upside, arriving as a side effect of a debugging
 * feature.
 */
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  // Silent unless something goes wrong — a build log full of upload chatter is how
  // the one line that matters gets missed.
  silent: !process.env.CI,
  widenClientFileUpload: false,
  sourcemaps: { deleteSourcemapsAfterUpload: true },
  // The build plugin otherwise reports its own usage (SDK version, options used) to
  // Sentry on every build — the production build log said so. Not visitor data, but
  // nothing we need to send. Verify by the absence of "Sending telemetry data" in a
  // Vercel build log, since this line is otherwise unobservable (11ak).
  telemetry: false,
  // ⚠️ `disableLogger` and `automaticVercelMonitors` are NOT set, and their absence
  // is the decision. Both are deprecated in favour of options under a `webpack.`
  // namespace, and this project builds with **Turbopack** — Next 16's default — where
  // the SDK's own warning says they are not supported. Setting them would have been
  // two lines that read as configuration, pass every check, and do nothing at all:
  // the inert-line defect (11ak). If a build log ever fills with SDK chatter, the
  // answer is `webpack.treeshake.removeDebugLogging`, not these.
});

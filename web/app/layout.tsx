import type { Metadata } from 'next';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { preinit, preload } from 'react-dom';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { FunnelTracker } from '@/components/FunnelTracker';
import { GoogleAnalytics } from '@/components/GoogleAnalytics';
import { RevealFocus } from '@/components/RevealFocus';
import { SITE_ORIGIN } from '@/lib/url';
import './globals.css';

/**
 * The two font files, preloaded as `next/font` did (the faces themselves are in
 * `globals.css` — see the note there for why they are committed files now).
 */
const FONT_FILES = ['/fonts/sora-latin-v1.woff2', '/fonts/jetbrains-mono-latin-v1.woff2'];

/**
 * The tag boot (lib/tagBoot.ts → public/tag-boot.js): starts Meta's pixel from <head>,
 * where Meta says it belongs, instead of after the page has loaded (~4 s sooner on a slow
 * phone, measured 2026-12-02). Google's tag deliberately stays after `load`: starting it
 * here too made the sign-up form ~2 s slower. Its privacy gates are the app's own,
 * compiled in. Emitted only when the file was built — `pnpm build` always
 * builds it; a bare `next dev` may not, and a <script> that 404s would put an error
 * in every page's console.
 */
const TAG_BOOT_SRC = '/tag-boot.js';
const TAG_BOOT_BUILT = existsSync(path.join(process.cwd(), 'public', 'tag-boot.js'));

/**
 * Google Search Console ownership proof. Renders
 * `<meta name="google-site-verification" content="…">` when set.
 *
 * An env var rather than a committed literal, so the token can be rotated without a
 * code change — and so this file says nothing untrue when it is absent: an empty
 * `verification` block emits no tag at all, rather than an empty one that would read
 * as a failed verification. Verifying this way is why NO Cloudflare DNS record and
 * no HTML file upload is needed.
 */
const googleSiteVerification = process.env['NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION'];

/**
 * Meta (Facebook) domain ownership proof, same pattern as Google's above: renders
 * `<meta name="facebook-domain-verification" content="…">` only when set. Meta reads it
 * off the home page's <head>, so no Cloudflare DNS record is needed.
 */
const metaDomainVerification = process.env['NEXT_PUBLIC_META_DOMAIN_VERIFICATION'];

const verification: Metadata['verification'] = {
  ...(googleSiteVerification ? { google: googleSiteVerification } : {}),
  ...(metaDomainVerification
    ? { other: { 'facebook-domain-verification': metaDomainVerification } }
    : {}),
};

export const metadata: Metadata = {
  title: {
    default: 'MajorCycle — Financial Terminal',
    template: '%s | MajorCycle',
  },
  description:
    'Where US, Australian and Canadian shares sit against their own history of falls, with financial health scores and analyst data. Educational, not advice.',
  // SITE_ORIGIN, not a re-typed literal — it disagreed with lib/url.ts until G1.
  metadataBase: new URL(process.env['NEXT_PUBLIC_SITE_URL'] ?? SITE_ORIGIN),
  ...(googleSiteVerification || metaDomainVerification ? { verification } : {}),
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  for (const href of FONT_FILES) {
    preload(href, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  }
  // `preinit` writes <script async src> into <head>, ahead of the app's own chunks.
  if (TAG_BOOT_BUILT) preinit(TAG_BOOT_SRC, { as: 'script', fetchPriority: 'high' });
  return (
    <html lang="en">
      <body>
        {/* First thing a keyboard reaches on every page, and invisible until it does:
            jumps past the header and menu (WCAG 2.4.1; beta review A-8). Both shells
            give their <main> this id — the signed-in AppShell and the public layout. */}
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        {children}
        <RevealFocus />
        {/*
          Real-user performance, and the ONLY instrument that can answer decision #33.
          Added 2026-09-07 (P9, `5A-006`).

          The audit recorded the ticker page's Lighthouse target as BLOCKED rather than
          unfinished, and this is why: three consecutive preview runs gave 370 / 540 /
          990 ms of blocking time, the same unchanged page has scored 85, 81, 76, 63 and
          62 on one machine, and no external lab tool can reach a page behind sign-in.
          This measures real visitors on real devices, grouped by route, so no single
          unlucky run can dominate and the SIGNED-IN pages are finally in scope.

          It reports nothing until there is traffic (11w) - which is the argument for
          switching it on BEFORE launch rather than after, not evidence that it is
          broken. Do not chase an empty dashboard.

          CSP: the script and its beacon are both same-origin (`/_vercel/speed-insights/*`),
          so `script-src 'self'` and `connect-src 'self'` already cover it and no new
          origin is added. A script with a `src` is judged by its URL, never by a nonce
          (11u), so the prerendered pages need no change either.
        */}
        <SpeedInsights />
        {/* Google Analytics: live host only, after load (the Meta pixel is started early by
            the tag boot above; this component is its fallback and its page-view sender
            for client-side moves), page addresses stripped of
            their query strings (lib/analytics.ts). Owner decision 15 Nov 2026, no banner. */}
        <GoogleAnalytics />
        {/* The funnel steps no single component owns: stock views, sign-up/pricing
            link presses and reading depth (components/FunnelTracker.tsx). */}
        <FunnelTracker />
      </body>
    </html>
  );
}

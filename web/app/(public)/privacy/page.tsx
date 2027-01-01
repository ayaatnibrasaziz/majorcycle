import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import { META_PIXEL_ID, metaPixelIdValid } from '@/lib/metaPixel';
import { SENTRY_DSN } from '@/lib/sentryOptions';
import { CAPTCHA_REQUIRED } from '@/lib/turnstile';
import { LegalDoc } from '@/components/LegalDoc';

export const metadata: Metadata = pageMetadata({
  path: '/privacy',
  title: 'Privacy Policy',
  description:
    'What personal information MajorCycle collects, how it is used, who processes it, how long it is kept, and the rights and choices you have.',
});

// ⚠️ Every Meta sentence below is CONDITIONAL ON THE PIXEL ID, exactly as the Sentry and
// Turnstile lines are on theirs: Meta becomes a recipient the moment the pixel is
// configured, and only then. NEXT_PUBLIC_ vars are baked at build time and this page is
// prerendered, so the disclosure and the pixel ship in one deploy (11bj v). What is sent
// is set in lib/metaPixel.ts (browser) and lib/metaServer.ts (Stripe webhook).
const META_ON = metaPixelIdValid(META_PIXEL_ID);

// BASELINE CONTENT — owner to review/customise before wide launch. Describes the
// data actually handled by the current stack (Supabase, Stripe, Resend, Vercel).
export default function PrivacyPage() {
  return (
    <LegalDoc
      title="Privacy Policy"
      // ⚠️ Moves with EVERY change to what this page says, including the ones
      // switched by a build flag below. 25 September 2026: the cookies-and-storage
      // clause and the complaints paragraph, which apply whatever is switched on —
      // so the date is no longer conditional (it was, while the latest change was).
      // 2 January 2027: the Watchlist (stocks followed; the cookie that remembers its view).
      // 27 November 2026: Meta advertising measurement — only when it is switched on.
      updated={'2 January 2027'}
      intro={
        <p>
          This policy explains what personal information MajorCycle collects, how we
          use it, and the choices you have. We aim to collect only what we need to
          run the Service.
        </p>
      }
      sections={[
        {
          heading: 'Information we collect',
          // The three clauses below were single sentences carrying five and six
          // semicolon-separated items. Set as lists, with the items and their
          // wording unchanged — the only additions are the lead-in lines the
          // grammar needs ("We collect:", "We use your information to:"). What
          // the policy SAYS is untouched; a privacy clause a reader has to
          // re-read to count is a presentation failure, not a drafting one.
          body: (
            <>
              <p>We collect:</p>
              <ul>
                <li>
                  account details you provide (email, and — if you choose — display
                  name and country);
                </li>
                <li>authentication data when you sign in with Google;</li>
                <li>billing information handled by our payment processor;</li>
                <li>your analysis activity within the app, and the stocks you follow on your Watchlist;</li>
                {/* Added 2026-09-25: /contact collects a name, email and message and
                    had never been listed. It is emailed to us through Resend (already a
                    listed provider) and not stored in our database —
                    app/(public)/contact/actions.ts. */}
                <li>
                  what you send us through the contact form or by email (your name, email
                  address and message), which we use to reply to you;
                </li>
                <li>
                  standard technical data (such as log and device information) needed
                  to operate and secure the Service;
                </li>
                {/* Added 2026-12-21: components/account/CheckoutQuestion.tsx. */}
                <li>your answer, if we ask why you left the payment page and you choose to tell us;</li>
                {/* Added 2026-11-15 with Google Analytics (lib/analytics.ts). */}
                <li>
                  how the website is used — which pages are visited, roughly where
                  visitors come from, and which features are used — measured with
                  Google Analytics; and
                </li>
                {/* Added 2026-08-15 (legal audit, finding 1). Refer-a-Friend takes
                    a third party's email and message, stores both in `referrals`,
                    and emails that person — the only personal information we hold
                    about someone who has never visited the site. APP 5 requires
                    telling an individual when their information is collected from
                    someone else; APP 3.6 governs collecting it at all. */}
                <li>
                  an email address and optional message you supply when you refer a
                  friend — we use these once to send that person your invitation, and
                  we tell them who referred them.
                </li>
              </ul>
            </>
          ),
        },
        {
          heading: 'How we use it',
          body: (
            <>
              <p>We use your information to:</p>
              <ul>
                <li>create and manage your account;</li>
                <li>provide the analysis features;</li>
                <li>take payment and manage your subscription;</li>
                <li>send you service and transactional emails;</li>
                <li>understand how the website is used, so we can improve it;</li>
                {META_ON ? (
                  <li>measure which of our ads on Facebook and Instagram lead to sign-ups and subscriptions;</li>
                ) : null}
                <li>prevent abuse; and</li>
                <li>comply with our legal obligations.</li>
              </ul>
              <p>We do not sell your personal information.</p>
            </>
          ),
        },
        {
          heading: 'Service providers',
          body: (
            <>
              <p>
                We share data with the vendors that run the Service on our behalf:
              </p>
              <ul>
                <li>
                  <strong>Supabase</strong> — database and authentication
                </li>
                <li>
                  <strong>Stripe</strong> — payments
                </li>
                <li>
                  <strong>Resend</strong> — email delivery
                </li>
                {/* "and site performance measurement" added 2026-09-07 (P9, 5A-006),
                    the same day `<SpeedInsights />` went into the root layout. Vercel was
                    already a listed processor, so this adds no RECIPIENT — but it widens
                    the PURPOSE from hosting to hosting plus measurement, and APP 6 is
                    about purpose. Precedent: the legal audit's finding 4 added Google to
                    this list the day Google Identity Services started loading.
                    ⚠️ The Cookies clause below is deliberately NOT touched, and that was
                    verified rather than assumed: the package's own source contains no
                    `document.cookie`, no `localStorage`, no `sessionStorage` and no
                    `navigator.userAgent` read. If that ever stops being true, this
                    paragraph and the cookie clause both have to move (11c-v: a sentence
                    stating a fact IS a copy of that fact). */}
                <li>
                  <strong>Vercel</strong> — hosting and site performance measurement
                </li>
                {/* ✅ Verified in the Cloudflare dashboard 2026-08-15: DNS Setup
                    "Full" (12 records, all DNS-only — Cloudflare is authoritative
                    DNS and registrar, and does NOT proxy site traffic), and Email
                    Routing is Enabled with two active rules forwarding
                    support@ and security@. Both halves of this line are true. */}
                {/* ⚠️ The Turnstile half is CONDITIONAL ON THE SITE KEY, for the same
                    reason as the Sentry line below: the check sends Cloudflare
                    signals about the visitor's browser and their IP address, so it
                    makes Cloudflare a recipient the moment it is on — and only then.
                    NEXT_PUBLIC_ vars are baked at build time and this page is
                    prerendered, so the disclosure and the check ship in one deploy. */}
                <li>
                  <strong>Cloudflare</strong> — DNS and email routing
                  {CAPTCHA_REQUIRED ? (
                    <>
                      , and a security check (Turnstile) on the sign-in, sign-up and
                      password pages that tells people apart from automated abuse. To do
                      that it receives your IP address and technical signals from your
                      browser; it does not receive your email address or password
                    </>
                  ) : null}
                </li>
                {/* Added 2026-08-15 (legal audit, finding 4). The collection
                    clause already acknowledged Google sign-in, but Google was
                    absent from the list that actually discharges APP 6 / APP 8.
                    `GoogleSignIn.tsx` loads Google Identity Services on /login
                    and /signup, so Google is a live recipient. */}
                <li>
                  <strong>Google</strong> — optional Google Sign-In. If you choose it,
                  Google confirms your identity to us and receives the fact that you
                  signed in; we never receive your Google password.
                </li>
                {/* Added 2026-11-15. What reaches Google is set in lib/analytics.ts:
                    page addresses WITHOUT their query strings (campaign tags only), our
                    own event names, no user id, no email. Google signals and ads
                    personalisation are off in the property; event data is kept 14
                    months. If any of that changes, this line changes with it (11c-v). */}
                <li>
                  <strong>Google Analytics</strong> — measuring how the website is used.
                  It receives the pages you visit, the features you use (such as running
                  a screen or downloading a report), your approximate location, your
                  device and browser type, and your IP address, which Google uses to
                  work out the location and does not store. We do not send your name,
                  your email address or your account details, and we do not use it for
                  advertising. When your subscription starts, renews, fails to renew or
                  ends, our server tells Google Analytics that it happened, with the plan
                  and the amount, linked to the same anonymous browser identifier, so we can
                  see which pages and sources lead to subscriptions; your card details,
                  name and email are never part of it. Google keeps this data for 14 months.
                </li>
                {META_ON ? (
                  <li>
                    <strong>Meta (Facebook and Instagram)</strong> — measuring our ads. When
                    you visit the website, Meta receives the pages you visit, a few of the
                    things you do here (creating an account, opening a stock, following
                    a stock, starting checkout), your browser and device type, and your IP address. When a
                    trial starts or a subscription is paid, our server tells Meta that it
                    happened, with the plan and the amount, linked to Meta’s browser
                    identifier and to a scrambled (one-way hashed) copy of your email address
                    and account identifier, which Meta uses only to match it to an ad. We
                    never send your name, your card details or anything you type into the
                    app. Meta uses this to tell us which ads work and to show our ads to
                    people likely to be interested; its own use is governed by Meta’s
                    privacy policy.
                  </li>
                ) : null}
                {/* Added with Layer H2, 2026-09-16 — error monitoring.
                    ⚠️ **CONDITIONAL ON THE DSN, AND THAT IS THE POINT.** Sentry is a
                    RECIPIENT of personal information the moment it is switched on, so
                    APP 6 and APP 8 need it named — and the ordering trap is real in
                    both directions: name it while monitoring is off and the policy
                    describes a disclosure that is not happening; forget to name it
                    when the DSN is set and the policy is a false statement about what
                    we do, which is 11c-v exactly (a sentence stating a fact IS a copy
                    of that fact, and prose is where copies go to drift unnoticed).
                    Tying the line to `NEXT_PUBLIC_SENTRY_DSN` removes the question:
                    Vercel bakes NEXT_PUBLIC_ vars at BUILD time and this page is
                    prerendered, so the disclosure and the feature ship in the same
                    deploy and cannot be out of step. A trap that depends on a human
                    remembering is one worth making structural (11o).
                    ⚠️ What actually reaches them is deliberately narrow — no cookies,
                    no headers, no IP address, no session replay — and `lib/sentryOptions.ts`
                    is where that is enforced rather than merely intended. */}
                {SENTRY_DSN ? (
                  <li>
                    <strong>Sentry</strong> — error monitoring. When something goes wrong
                    we send a technical report of the failure: what broke, on which page,
                    and the account identifier it happened to. We do not send your name,
                    your email address, your IP address, the contents of your session, or
                    any recording of your screen.
                  </li>
                ) : null}
              </ul>
              <p>
                Each processes data only to provide their service to us, under
                contract.
              </p>
              {/* Added 2026-08-15 (legal audit, finding 2) — APP 8, cross-border
                  disclosure. Verified live: the Supabase project and the Resend
                  account are both us-east-1; Stripe and Vercel are US-based. The
                  business is Australian and nothing anywhere said data leaves
                  Australia. ⚠️ CLAUDE.md 11n — `us-east-1` had been written down
                  correctly TWICE in architecture.md as a LATENCY fact, and nobody
                  had connected it to jurisdiction. */}
              <p>
                <strong>Where your information is stored.</strong> These providers
                host and process data outside Australia, principally in the United
                States. By using the Service you agree to your personal information
                being disclosed to these overseas recipients. We take reasonable steps
                to ensure they handle it consistently with this policy, but Australian
                Privacy Principle 8.1 may not apply to them and you may not be able to
                seek redress under the Privacy Act 1988 in respect of their handling.
              </p>
            </>
          ),
        },
        {
          // Widened 2026-09-25, from a sweep of what the site ACTUALLY stores: the
          // old clause named only the session cookie, while Browse keeps the chosen
          // horizon in localStorage (`mc:browse-horizon`, `mc:browse-custom`), the
          // screener keeps the latest results in sessionStorage (lib/analysis.tsx),
          // and Google's One Tap sets `g_state` on our domain once its prompt is
          // closed (components/GoogleSignIn.tsx calls `prompt()`). Speed Insights
          // uses neither (see the Vercel note above), and neither does Sentry: its
          // only storage read is trace-linking, which touches sessionStorage solely
          // under `linkPreviousTrace: 'session-storage'` (default 'in-memory'), and
          // tracing is off here anyway (`tracesSampleRate: 0`).
          heading: 'Cookies and storage on your device',
          body: (
            <p>
              We use cookies that are necessary to keep you signed in and to secure
              the Service (including the authentication session), and one that remembers
              how you last viewed your Watchlist. If you use Google
              sign-in, Google may also set a cookie that remembers whether you closed
              its sign-in prompt. The app keeps a few settings in your browser&rsquo;s
              own storage — such as your chosen time horizon and your latest screen
              results — so it remembers them between pages and visits; these stay on
              your device. Google Analytics sets its own cookies on our website so it can
              tell a returning visitor from a new one; you can block them
              in your browser settings, or with Google’s opt-out add-on, without
              affecting how the Service works.{' '}
              {META_ON ? (
                <>
                  We also use Meta’s advertising cookies, which Meta uses to measure our
                  Facebook and Instagram ads and may use to recognise your browser on other
                  websites. You can block them in your browser settings, and manage how Meta
                  uses them in your Facebook or Instagram ad settings, without affecting how
                  the Service works.
                </>
              ) : (
                <>We do not use cookies or storage for advertising or to track you across other websites.</>
              )}
            </p>
          ),
        },
        {
          heading: 'Data retention',
          // Second paragraph added 2026-08-15 (legal audit, finding 3). The clause
          // above implied deletion is immediate and total; two things in the real
          // system say otherwise, and both are deliberate:
          //   • deletion is a 30-day SCHEDULED purge (ACCOUNT_DELETION_GRACE_DAYS),
          //     recoverable by signing back in during the window;
          //   • `trial_tombstones` keeps a SHA-256 hash of the email FOREVER, on
          //     purpose and deliberately not a foreign key, so a purged account
          //     cannot farm a second free trial.
          // The hash is strongly pseudonymised and defensible — but retaining
          // anything derived from a deleted user's email has to be stated.
          body: (
            <>
              <p>
                We keep your personal information for as long as your account is active
                and as needed to provide the Service, then for any period required to
                meet legal, tax, or accounting obligations, after which it is deleted or
                anonymised.
              </p>
              <p>
                If you ask us to delete your account, we schedule it and permanently
                delete it after 30 days — you can cancel during that window by signing
                back in. After deletion we retain a one-way cryptographic hash of your
                email address, which cannot be reversed to identify you, solely to
                enforce our one-free-trial-per-person limit. We also keep billing
                records for as long as tax law requires.
              </p>
            </>
          ),
        },
        {
          heading: 'Your rights',
          // Complaints paragraph added 2026-09-25. Australian Privacy Principle 1.4(e)
          // asks a privacy policy to say how someone can complain about a breach and
          // how the complaint will be handled; the policy said how to REQUEST things
          // and never how to COMPLAIN. 30 days is the OAIC's own expectation for a
          // response before it will take a complaint up.
          body: (
            <>
              <p>
                Depending on where you live, you may have rights to access, correct,
                or delete your personal information, or to object to certain
                processing. To make a request, or to close your account,{' '}
                <a href="/contact">contact us</a> and we will respond in line with
                applicable law.
              </p>
              <p>
                If you think we have mishandled your personal information, email{' '}
                <a href="mailto:support@majorcycle.com">support@majorcycle.com</a> with
                the details. We will acknowledge your complaint, look into it, and
                reply within 30 days. If you are not satisfied with our reply, you can
                complain to the Office of the Australian Information Commissioner at{' '}
                <a href="https://www.oaic.gov.au">oaic.gov.au</a>.
              </p>
            </>
          ),
        },
        {
          heading: 'Contact',
          body: (
            <p>
              Privacy questions or requests can be sent to{' '}
              <a href="mailto:support@majorcycle.com">support@majorcycle.com</a>.
            </p>
          ),
        },
      ]}
    />
  );
}

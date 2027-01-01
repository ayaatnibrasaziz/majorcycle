import { trackMeta } from './metaPixel';

/**
 * Google Analytics 4 — what it may see, and the one place that says so.
 *
 * Owner decision, 15 Nov 2026: GA4 on the live site, NO cookie banner (we are an
 * Australian business; the Privacy Act requires notice, which the privacy policy
 * gives). Google signals OFF, ads personalisation OFF, event data kept 14 months —
 * those three live in Google's dashboard and are written down here so they are not
 * only in someone else's UI (11bj: a setting you cannot grep is a copy that drifts).
 *
 * ── What leaves the browser, and what never does ──────────────────────────────
 * Every page view and event carries a page address. This site has addresses that
 * must never reach a third party — `/login?next=…`, an `?error=` from the auth
 * callback, a screener's query string. Three layers, in order of strength:
 *   1. the tag never LOADS on a page whose address (or referrer) carries anything
 *      but campaign tags (`isShareableAddress` — read its note: the tag's own first
 *      hit ignores every setting below);
 *   2. `cleanLocation()` builds every address we hand over afterwards: origin +
 *      path, plus ONLY the utm_* campaign tags; enhanced measurement is OFF in the
 *      dashboard, so nothing automatic fires on a later move;
 *   3. the dashboard's "Redact data" list blanks 17 named keys if one ever arrives.
 *
 * ── GA_SETUP: what lives in Google's dashboard, not here (re-check if data looks wrong)
 *   - Google signals OFF; event + user data kept 14 months; enhanced measurement OFF.
 *   - Redact data: email, and the query keys next, error, error_description, code,
 *     token_hash, token, access_token, refresh_token, type, session_id, billing,
 *     reason, plan, mode, email, q, id (NOT `checkout`, which counts trial sign-ups).
 *   - Custom dimensions for our event parameters, or the reports cannot show them —
 *     the full list is `EXPECTED["dimensions"]` in ga_insights.py (34 on 2026-12-05,
 *     two of them USER-scoped: plan_state, free_screens_left) — and custom metrics
 *     (tickers, rows, attempt, results, seconds, unavailable, opened). A NEW parameter
 *     is invisible in every report until it is registered there AND added to that list.
 *   - Key events: sign_up, begin_checkout, trial_started, subscription_started,
 *     trial_converted, purchase.
 *   - Billing events (trial_started and everything after it) come from the SERVER —
 *     lib/analyticsServer.ts, with the Measurement Protocol secret GA_MP_API_SECRET.
 *   `python ga_insights.py config` (mc-video-tools/insights) reads all of this back from
 *   Google and fails on any difference. A path on this site
 * is never personal (`/stocks/us/AAPL` names a company, not a reader), and the
 * tags are what tells the owner a visit came from Reddit or YouTube.
 *
 * No user id, no email, no name — Google's terms forbid it and nothing here sends
 * one. Event parameters are counts and labels we write ourselves.
 *
 * ── Where it runs ───────────────────────────────────────────────────────────────
 * ONLY on the production host. Not localhost (the e2e suite would fill the reports
 * with robots), not a Vercel preview (the owner's own clicks while reviewing), not
 * the downloaded report (a `file://` page). One host list, below.
 */

export const GA_MEASUREMENT_ID = 'G-61W3M3VW41';

/** The hosts a real reader is on. Anything else loads nothing and sends nothing. */
const ANALYTICS_HOSTS: ReadonlySet<string> = new Set(['www.majorcycle.com', 'majorcycle.com']);

export function analyticsEnabledFor(hostname: string): boolean {
  return ANALYTICS_HOSTS.has(hostname);
}

/**
 * "Don't count this browser" — for the owner's own devices (2026-11-16).
 *
 * Opening `https://www.majorcycle.com/#analytics-off` once in a browser stores a flag
 * there, and from then on the tag never LOADS in that browser: nothing is sent, so
 * nothing needs filtering out later. `#analytics-on` undoes it. Per browser and device,
 * and lost if that browser's site data is cleared — chosen over Google's IP-address
 * filter because a home or mobile IP changes without warning and the filter then
 * silently stops matching. Anyone may opt themselves out; that is harmless.
 */
export const OPT_OUT_KEY = 'mc:analytics-off';

export function analyticsOptedOut(): boolean {
  try {
    return window.localStorage.getItem(OPT_OUT_KEY) === '1';
  } catch {
    return false; // storage blocked: nothing to read, so the default applies
  }
}

/** Reads `#analytics-off` / `#analytics-on` from the address and stores the choice. */
export function applyOptOutFromHash(hash: string): void {
  try {
    if (hash === '#analytics-off') window.localStorage.setItem(OPT_OUT_KEY, '1');
    else if (hash === '#analytics-on') window.localStorage.removeItem(OPT_OUT_KEY);
  } catch {
    // storage blocked: the switch cannot be remembered, and the tag behaves as usual
  }
}

/**
 * The origins Google's documented CSP for GA4 needs. Site-wide, never per route: a
 * client-side navigation keeps the policy of the page the reader started on
 * (lib/turnstile.ts records the day that bit us).
 */
export const GA_CSP = {
  // ⚠️ NOT Google's documented `https://*.googletagmanager.com`. That would let any
  // script from Tag Manager run — including `gtm.js?id=GTM-<anyone's container>`,
  // a well-known way to turn a small HTML injection into arbitrary JavaScript,
  // because a container is code its OWNER writes. A path ending in `/` is a prefix
  // match, so this admits `gtag/js` (and the `gtag/destination` it may fetch) and
  // nothing else on the host. Measured on the wire: GA4 needs no other script.
  script: ['https://www.googletagmanager.com/gtag/'],
  connect: [
    'https://*.google-analytics.com',
    'https://*.analytics.google.com',
    'https://*.googletagmanager.com',
  ],
  img: ['https://*.google-analytics.com', 'https://*.googletagmanager.com'],
} as const;

/**
 * Query keys Google may see in a page address we build: the campaign tags, the
 * screener horizon (`?preset=long` is a setting, not a person), and `checkout`
 * (`success` / `cancelled` — how a trial sign-up is counted, see GA_SETUP below).
 */
/**
 * The campaign tags we keep — the five standard ones, and no other `utm_*`. Exported so
 * `proxy.ts` lifts exactly these onto the sign-in page: lifting any other (`utm_id`,
 * which ad platforms add) would make that page an address this gate refuses, and the
 * tag would not load there at all.
 */
export const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const;

const KEPT_PARAMS: readonly string[] = [
  ...UTM_KEYS,
  'checkout', 'preset', 'pullback', 'profit', 'lookback',
];

/**
 * Keys that may be PRESENT when the tag starts, although we never forward them
 * ourselves. The tag's own first hit sends the raw address, so these reach Google's
 * script — and are blanked in the browser by the property's "Redact data" list
 * before anything is sent (both are on it; verified on the wire 2026-11-15).
 * `next` is a path on this site (`/login?next=/stocks/au/BHP`), `error` a fixed code
 * (`auth_callback_failed`). Without them a reader who arrives at a "please sign in"
 * link would not be counted at all on that page. Anything NOT on either list — a
 * token, a code, a Stripe session id — still keeps the tag from loading.
 */
// `fbclid`: Meta appends it to EVERY ad click (2026-11-27, Philippines campaign). Without
// it here the landing page of every Meta ad would load neither tag, and the visit that
// matters most would be the one never counted. It is an ad-click id, not a person; the
// Meta pixel needs it in the raw address to credit the click (lib/metaPixel.ts), and
// `cleanLocation` still never forwards it to Google.
// `tour`: `?tour=1`, our own flag on the Screener and Results while the onboarding tour
// shows a reader its example (lib/tour/store.ts). It names no one.
const GATE_ALSO_ALLOWS = ['next', 'error', 'fbclid', 'tour'];

/** A query key the gate below lets through. */
export function isKnownParam(key: string): boolean {
  return KEPT_PARAMS.includes(key) || GATE_ALSO_ALLOWS.includes(key);
}

/**
 * The address Google is allowed to see: origin + path + utm tags. Never the rest of
 * the query, never the fragment. An unparseable input yields '' rather than itself.
 */
export function cleanLocation(href: string): string {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return '';
  }
  const kept = new URLSearchParams();
  for (const k of KEPT_PARAMS) {
    const v = url.searchParams.get(k);
    if (v) kept.set(k, v);
  }
  const q = kept.toString();
  return `${url.origin}${url.pathname}${q ? `?${q}` : ''}`;
}

/**
 * May the tag START on this page? Only when neither address carries anything beyond
 * campaign tags — and this is the guarantee, not `cleanLocation()`.
 *
 * ⚠️ WHY A GATE AND NOT ONLY A CLEANER. Measured 2026-11-15 under the live hostname,
 * four configurations of the tag, enhanced measurement on AND off: the tag sends one
 * page view of its own the moment it loads, built from the RAW `document.location`
 * and `document.referrer`. `send_page_view: false`, `page_location` in `config`, and
 * a global `set` before `config` were each ignored by that one hit — every other hit
 * honoured the cleaned address. Google's panel says the same thing in words: with
 * enhanced measurement off "your property will be getting standard page views".
 * A cleaner cannot reach a value it is never asked for, so the tag simply does not
 * load while either address is dirty; the first client-side move to a clean page
 * loads it there instead (components/GoogleAnalytics.tsx). The dashboard's
 * "Redact data" list (18 keys: next, error, code, token_hash…) is the second layer,
 * and it is only a second layer: it names keys, and a key nobody listed would pass.
 *
 * A fragment counts too, unless it is a plain in-page anchor (`#sec-thesis`): an
 * auth provider's implicit flow puts tokens there.
 */
export function isShareableAddress(href: string): boolean {
  if (!href) return true;
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return false;
  }
  for (const key of url.searchParams.keys()) {
    if (!isKnownParam(key)) return false;
  }
  return url.hash === '' || /^#[\w-]*$/.test(url.hash);
}

/** A referrer keeps only its origin and path — another site's query is not ours to pass on. */
export function cleanReferrer(href: string): string {
  if (!href) return '';
  try {
    const url = new URL(href);
    return `${url.origin}${url.pathname}`;
  } catch {
    return '';
  }
}

/**
 * Every parameter we send that Google must have REGISTERED to show it — the ONE list.
 * `e2e/analytics.spec.ts` fails if a `track()` call sends a key that is in neither this
 * list nor `GA_BUILT_IN_PARAMS`, and `ga_insights.py config` reads these arrays out of
 * this file and fails if Google's custom definitions lack any of them. So a new
 * parameter cannot ship invisible: add it here, then register it in GA Admin → Custom
 * definitions (same name, same scope), then run the config check.
 */
export const GA_CUSTOM_DIMENSIONS = [
  'method', 'plan', 'preset', 'market', 'ticker', 'feature', 'location', 'reason', 'format',
  'purpose', 'payment_type', 'during_trial', 'form', 'place', 'page', 'label', 'section',
  'article', 'depth', 'filter', 'step', 'provider', 'example', 'source', 'outcome', 'built_from',
  'basket', 'sector', 'free', 'free_left', 'reused', 'free_used',
] as const;
/** User-scoped (Google "user properties"): see `AnalyticsUser`. */
export const GA_USER_DIMENSIONS = ['plan_state', 'free_screens_left'] as const;
export const GA_CUSTOM_METRICS = [
  'tickers', 'rows', 'attempt', 'results', 'seconds', 'unavailable', 'opened',
] as const;
/** Google's own recommended-event parameters: reported without registering. */
export const GA_BUILT_IN_PARAMS = [
  'search_term', 'content_type', 'content_id', 'items', 'item_id', 'item_name', 'item_category',
  'currency', 'value', 'price', 'quantity',
] as const;

/** The events we send ourselves. A closed list, so a typo is a type error. */
export type AnalyticsEvent =
  | 'login'
  | 'sign_up'
  | 'onboarding_complete'
  | 'view_paywall'
  | 'begin_checkout'
  | 'open_billing_portal'
  | 'run_screen'
  | 'export_results'
  | 'download_report'
  | 'request_ticker'
  | 'refer_friend'
  | 'generate_lead'
  | 'account_deletion_requested'
  | 'film_sound_on'
  // Added 2026-11-27 so the funnel can be read end to end (Philippines campaign). Google's
  // RECOMMENDED names where one fits, so its standard reports pick them up unaided:
  //   view_item       a Stock Detail page (items[0] = the ticker; GA's item reports)
  //   search          a stock found through a search box (search_term = the TICKER
  //                   chosen, never the words typed)
  //   select_content  a sign-up / sign-in / pricing link (content_type 'cta')
  // and our own for the rest:
  | 'view_item'
  | 'search'
  | 'select_content'
  | 'filter_results'
  | 'read_article'
  | 'view_section'
  | 'ui_click'
  | 'form_error'
  // Added 2026-12-04 so the pieces built for the Philippines funnel can be read on
  // their own (owner: "know what the user did with the new elements"). Each carries a
  // `step` from a fixed list we wrote — never anything a reader typed:
  //   run_screen   also carries `free: true` when the screen used a free run
  //   (start_here, the Browse "New here?" card, retired with the card in the simplify
  //   plan's Stage 6, 12 Dec 2026 — first-time help belongs to onboarding)
  //   check_email  the screen after an email sign-up: shown / open_inbox / resend /
  //                resend_failed / change_address, with `provider` = which inbox button
  //                (gmail, yahoo, outlook, icloud, proton) or 'other' — the
  //                provider's name only, never the address
  | 'check_email'
  // Added 2026-12-05 before the re-engagement email (owner: "access to all data based on
  // what the user will be doing"). Labels and counts we write — never a ticker list:
  //   select_basket    a quick basket chip (`basket` = its id: all, sp500, mag7…), or
  //                    `sector` (with the sector's name, OUR label) / `industry`
  //   run_screen       now also carries `built_from` (how the selection was built:
  //                    basket_all, sector, search, csv, rerun — joined with '+'),
  //                    and for a free screen `free_left` (after this one) and `reused`
  //   screen_finished  how a screen ENDED: `outcome` complete / empty / cancelled /
  //                    lapsed, with tickers, results, unavailable, seconds, preset, free
  //   free_screen      the free-screen moments that are not a run: used_up (the
  //                    database refused a fourth), start_failed, kept_for_next (a free
  //                    screen that scored nothing, kept for the next Run)
  //   view_paywall     on /run now also carries `free_used` (how many free screens)
  | 'select_basket'
  | 'screen_finished'
  | 'free_screen'
  // Added 2026-12-18 with the onboarding tour (docs/onboarding-plan.md). Google's own
  // names for a walkthrough, so its standard reports pick them up:
  //   tutorial_begin / tutorial_complete  the first page shown / the last page finished
  //   tour_step    each step the first time it is reached (`step` = 1…17, `source` =
  //                first | replay | resume), so the step people leave at can be read
  //   tour_later   'Finish later' pressed (`step` = where)
  //   tour_choice  the last page's answer (`step` = trial | subscribe | free | fix,
  //                or back = the browser's Back button on the last pages)
  | 'tutorial_begin'
  | 'tutorial_complete'
  | 'tour_step'
  | 'tour_later'
  | 'tour_choice'
  // Added 2026-12-21: why a reader left Stripe's payment page (`reason` = an id from
  // lib/checkoutFeedback.ts, or 'closed'). The database keeps its own copy.
  | 'checkout_feedback'
  // Added 2026-12-31 with the Watchlist: a stock followed, taken off, or opened on it
  // (`ticker`, and for an add `source` = search or quick_add; both already registered).
  // Meta hears only that a stock was followed, as AddToWishlist (lib/metaPixel.ts).
  | 'watchlist_add'
  | 'watchlist_remove'
  | 'watchlist_open';

/**
 * Who the reader is, in the only two terms analytics may know: their PLAN STATE (the
 * sidebar's own label, slugged — no_plan, trial_active, active, cancelling,
 * payment_due, access_paused, on_hold, cancelled) and how many FREE SCREENS they have
 * left ('0'–'3', or 'n/a' with a plan). Sent as Google user properties, so every event
 * can be split by them — "what do free readers with screens left do?" — without a user
 * id, an email or anything else that names a person.
 */
export interface AnalyticsUser {
  plan_state: string;
  free_screens_left: string;
}

let analyticsUser: AnalyticsUser | null = null;

/** The sidebar label as a user-property value: "Trial active" → "trial_active". */
export function planStateSlug(label: string): string {
  // ⚠️ The free plan's label became "Free" (simplify plan, 2026-12); its slug stays
  // `no_plan`, so the `plan_state` dimension keeps one value for one state across the
  // rename rather than splitting the history in two.
  if (label.trim() === 'Free') return 'no_plan';
  return label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
}

/** Called by the signed-in shell on each render of a new state; safe before the tag loads. */
export function setAnalyticsUser(user: AnalyticsUser): void {
  analyticsUser = user;
  try {
    gtag()?.('set', 'user_properties', user);
  } catch {
    // Analytics must never break the page.
  }
}

/**
 * A form error as a short, safe label for `form_error`: the message WE show (our own
 * copy, via friendlyAuthError), cut to 80 characters — or 'other' if it could carry a
 * reader's data (an email address, a long number), which a passed-through provider
 * message in principle might.
 */
export function formErrorReason(message: string): string {
  if (message.includes('@') || /\d{6,}/.test(message)) return 'other';
  return message.replace(/\s+/g, ' ').trim().slice(0, 80) || 'other';
}

type Params = Record<string, string | number | boolean | Array<Record<string, string | number>>>;

type Gtag = (...args: unknown[]) => void;

function gtag(): Gtag | null {
  if (typeof window === 'undefined') return null;
  const w = window as Window & { gtag?: Gtag };
  return typeof w.gtag === 'function' ? w.gtag : null;
}

/**
 * Send one event. A no-op wherever analytics is not running — off the production
 * host, before the reader's first page has set it up, or with a blocker installed —
 * so a caller never has to ask.
 */
export function track(
  event: AnalyticsEvent,
  params: Params = {},
  opts: { metaEventId?: string } = {},
): void {
  // Meta hears a handful of these (lib/metaPixel.ts decides which); it guards itself.
  // `metaEventId` goes to Meta ONLY: it pairs a browser event with the same event sent
  // from our server, so Meta counts it once (lib/metaServer.ts). Google never sees it.
  trackMeta(event, params, opts.metaEventId);
  try {
    const g = gtag();
    if (g) {
      g('event', event, params);
      return;
    }
    // Not installed YET: the tag waits for the page to finish loading, so anything a
    // page records the moment it appears (a paywall, a first-login screen) would be
    // lost. Hold it until `installAnalytics` runs — and only on the live host, so a
    // queue never grows where the tag will never come.
    if (
      typeof window !== 'undefined' &&
      analyticsEnabledFor(window.location.hostname) &&
      !analyticsOptedOut() &&
      pending.length < 20
    ) {
      pending.push([event, params]);
    }
  } catch {
    // Analytics must never break the thing the reader was doing.
  }
}

/** Events recorded before the tag was installed (see `track`). */
const pending: Array<[AnalyticsEvent, Params]> = [];

/**
 * Record a page view for the current address (cleaned).
 *
 * ⚠️ WAITS FOR A TITLE. The ticker page streams its `<title>` in after the route has
 * changed (CLAUDE.md, P7: it sits in the body), so a view sent on the path change
 * reached Google with a BLANK page name — measured 2026-11-15 on /stocks/us/AAPL,
 * while every other page's name was right. Up to 3 s, then it goes anyway.
 */
export function trackPageView(waited = 0): void {
  const g = gtag();
  if (!g) return;
  if (!document.title && waited < 3000) {
    window.setTimeout(() => trackPageView(waited + 100), 100);
    return;
  }
  try {
    g('set', {
      page_location: cleanLocation(window.location.href),
      page_referrer: cleanReferrer(document.referrer),
      page_title: document.title,
    });
    g('event', 'page_view');
  } catch {
    // As above.
  }
}

/**
 * Install the tag. Called once, after the page has finished loading, so Google's
 * script never competes with the page the reader is waiting for.
 */
export function installAnalytics(): boolean {
  if (typeof window === 'undefined' || !analyticsEnabledFor(window.location.hostname)) {
    return false;
  }
  if (analyticsOptedOut()) return false;
  const w = window as Window & { dataLayer?: unknown[]; gtag?: Gtag };
  if (w.gtag) return true;
  if (!isShareableAddress(window.location.href) || !isShareableAddress(document.referrer)) {
    return false;
  }
  w.dataLayer = w.dataLayer ?? [];
  // gtag.js reads the `arguments` OBJECT off the queue, not an array — the shape
  // Google's own snippet pushes. An array is silently ignored.
  w.gtag = function gtagShim() {
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer!.push(arguments);
  };
  // Advertising use refused outright, before anything else is queued. Measured
  // 2026-11-15: with only `allow_google_signals: false` in the config, the tag still
  // tried to post every hit to www.google.com/g/collect (an advertising endpoint,
  // `npa=0`) — the CSP refused it, but the attempt should not happen at all. Consent
  // mode's `denied` for the three ad signals is the switch Google documents for that.
  w.gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'granted',
  });
  w.gtag('set', { allow_google_signals: false, allow_ad_personalization_signals: false });
  w.gtag('js', new Date());
  // ⚠️ `set` BEFORE `config`, not only inside it. Measured 2026-11-15 under the live
  // hostname: with the cleaned address passed to `config` alone, the tag's own
  // first page view still went out with the RAW address, query string and all.
  // A global `set` reaches every hit the tag sends, its automatic ones included.
  w.gtag('set', {
    page_location: cleanLocation(window.location.href),
    page_referrer: cleanReferrer(document.referrer),
  });
  // Before `config`, so the tag's own first page view already carries them.
  if (analyticsUser) w.gtag('set', 'user_properties', analyticsUser);
  // The FIRST page view is the tag's own (it sends one on load whatever `config`
  // says — see `isShareableAddress`). Leaving `send_page_view` at its default means
  // exactly one is sent: measured, `config` plus the tag's own collapse into one
  // hit, where `send_page_view: false` plus a manual event counted the page TWICE.
  // Every later page is `trackPageView()`, called on each path change.
  // ⚠️ `user_properties` IN `config` as well as the `set` above. Measured live
  // 2026-12-05: the global `set` reached every later event but NOT the tag's own first
  // page view, so a reader who opened one page and left was never labelled.
  w.gtag('config', GA_MEASUREMENT_ID, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    ...(analyticsUser ? { user_properties: analyticsUser } : {}),
  });
  // Queued AFTER `config`, so they carry this page's cleaned address.
  for (const [event, params] of pending.splice(0)) w.gtag('event', event, params);
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
  document.head.appendChild(s);
  return true;
}

import {
  analyticsEnabledFor,
  analyticsOptedOut,
  isKnownParam,
  isShareableAddress,
  type AnalyticsEvent,
} from './analytics';

/**
 * Meta Pixel — the browser half of Meta advertising measurement (owner decision,
 * 2026-11-27, for the Philippines Reels campaign).
 *
 * ── What it is for ──────────────────────────────────────────────────────────────
 * Meta needs to know which ad produced a signup or a trial, so it can show the ad to
 * more people like them. It is NOT where the product is studied: every step of the
 * funnel already goes to Google Analytics (lib/analytics.ts), and that is where drop-off
 * is read. Meta gets the milestones only — see `META_EVENTS`.
 *
 * ── No consent banner, on purpose ───────────────────────────────────────────────
 * Owner decision 2026-11-27: no banner and no opt-out control. The privacy policy
 * names Meta and says what is shared. The one exception is a visitor whose browser is
 * set to a European time zone, where the law requires a yes BEFORE an advertising
 * cookie: the pixel simply never loads for them (`inEuropeanTimeZone`). We do not
 * advertise there. It is a time-zone check, not a location — approximate by design.
 *
 * ── What may leave the browser ─────────────────────────────────────────────────
 * The pixel sends the page address and referrer with every hit, exactly as GA's first
 * hit does, so it shares GA's gate: it never loads, and never sends, while either
 * address carries anything but campaign tags (`isShareableAddress`). Never an email or
 * a name: `autoConfig` is OFF (no automatic button/form scraping), and automatic
 * advanced matching must stay OFF in Events Manager (META_SETUP below). The server
 * half (lib/metaServer.ts) sends trials and payments, with hashed identifiers only.
 *
 * ── META_SETUP: what lives in Meta's dashboard, not here ────────────────────────
 *   - Events Manager → the pixel → Settings: "Automatic advanced matching" OFF,
 *     "Track events automatically without code" OFF.
 *   - Business settings → Brand safety → Domains: majorcycle.com verified (DNS TXT).
 *   - The Conversions API token lives in Vercel as META_CAPI_TOKEN (production only).
 *
 * ── Where it runs ───────────────────────────────────────────────────────────────
 * Only where GA runs (the production host), only when `NEXT_PUBLIC_META_PIXEL_ID` is set
 * at build time, and never in a browser the owner switched off with `#analytics-off`.
 */

export const META_PIXEL_ID = process.env['NEXT_PUBLIC_META_PIXEL_ID'] ?? '';

/** A Meta pixel id is a 15–16 digit number. Anything else is a config mistake: load nothing. */
export function metaPixelIdValid(id: string): boolean {
  return /^\d{15,16}$/.test(id);
}

/**
 * The origins the pixel needs. The SCRIPT is limited to the two paths Meta serves the
 * pixel from — not the whole host, which also serves other people's code. Images and
 * beacons go to www.facebook.com (`/tr/`); neither can run code.
 */
export const META_CSP = {
  script: ['https://connect.facebook.net/en_US/fbevents.js', 'https://connect.facebook.net/signals/'],
  // `properties:` is not a website. Inside Facebook's Android app Meta's script asks the
  // APP for the click id at `properties://browser/clickID` when the address has none; the
  // scheme exists nowhere else, so a normal browser can reach nothing through it. Blocked
  // until 2026-12-23, when the live site was driven with the app's own user agent.
  connect: ['https://www.facebook.com', 'https://connect.facebook.net', 'properties:'],
  img: ['https://www.facebook.com'],
} as const;

/** EU/EEA, UK and Switzerland, read from the browser's own time-zone setting. */
export function inEuropeanTimeZone(timeZone: string): boolean {
  if (timeZone.startsWith('Europe/')) return true;
  return ['Atlantic/Reykjavik', 'Atlantic/Canary', 'Atlantic/Madeira', 'Atlantic/Azores', 'Atlantic/Faroe'].includes(
    timeZone,
  );
}

function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
  } catch {
    return '';
  }
}

/** One Meta event for one of OUR events, or nothing. */
export interface MetaEvent {
  name: string;
  /** Standard events go through `track`; our own names through `trackCustom`. */
  custom: boolean;
  params: Record<string, string | number | string[]>;
  /** Shared with the server copy of the same event so Meta keeps one (48 h window). */
  eventId?: string;
}

/**
 * Which of our events Meta hears. Standard names where Meta has one (it optimises on
 * those), our own for the two retargeting signals. Everything else stays in GA only.
 *
 * Which channel sends each milestone:
 *   - CompleteRegistration: SERVER ONLY, at the first completed sign-in
 *     (app/(app)/actions.ts, `reg_<user id>`) — the email is confirmed (or Google
 *     verified it) and the welcome screen accepted. Until 2026-12-02 the browser also
 *     sent it when the sign-up FORM was submitted; Meta keeps the first of a pair, so a
 *     typo'd, fake or never-confirmed email counted as a result and the ads learned to
 *     find more of them (owner: pay only for completed sign-ups). GA still records the
 *     form submit as `sign_up`.
 *   - InitiateCheckout: SERVER ONLY (app/api/checkout/route.ts). The browser leaves for
 *     Stripe the instant the session exists, so a browser hit there is the one most
 *     likely to be lost, and the server copy carries everything Meta matches on.
 *   - StartTrial / Subscribe / Purchase: server only — they happen at Stripe.
 */
export function metaEventFor(event: AnalyticsEvent, params: Record<string, unknown>): MetaEvent | null {
  const str = (v: unknown) => (typeof v === 'string' ? v : undefined);
  switch (event) {
    case 'view_item': {
      const item = (Array.isArray(params['items']) ? params['items'][0] : null) as Record<string, unknown> | null;
      const ticker = str(item?.['item_id']);
      const market = str(item?.['item_category']);
      return {
        name: 'ViewContent',
        custom: false,
        params: {
          content_type: 'stock',
          ...(ticker ? { content_ids: [ticker] } : {}),
          ...(market ? { content_category: market } : {}),
        },
      };
    }
    case 'view_paywall': {
      const feature = str(params['feature']);
      return { name: 'ViewPaywall', custom: true, params: feature ? { feature } : {} };
    }
    case 'run_screen':
      // `free` lets Meta build an audience of readers who used a free screen (2026-12-05)
      // — a yes/no we set, nothing about what they screened.
      return { name: 'RunScreen', custom: true, params: { free: params['free'] === true ? 'yes' : 'no' } };
    case 'watchlist_add':
      // Meta's standard name for saving something to come back to (2027-01-02). Which
      // stock is not sent: a list of what someone follows is theirs.
      return { name: 'AddToWishlist', custom: false, params: { content_type: 'stock' } };
    default:
      return null;
  }
}

type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue?: unknown[];
  push?: unknown;
  loaded?: boolean;
  version?: string;
};

function fbq(): Fbq | null {
  if (typeof window === 'undefined') return null;
  const f = (window as Window & { fbq?: Fbq }).fbq;
  return typeof f === 'function' ? f : null;
}

/** True when this browser, on this page, may run the pixel at all. */
export function metaPixelAllowedHere(): boolean {
  if (typeof window === 'undefined') return false;
  if (!metaPixelIdValid(META_PIXEL_ID)) return false;
  if (!analyticsEnabledFor(window.location.hostname)) return false;
  if (analyticsOptedOut()) return false;
  if (inEuropeanTimeZone(browserTimeZone())) return false;
  return true;
}

/** Both addresses the pixel will send must be shareable, for THIS hit. */
function addressesClean(): boolean {
  return (
    isShareableAddress(window.location.href) &&
    (isShareableAddress(document.referrer) || isMetaAddress(document.referrer))
  );
}

/**
 * Meta's own redirect page (`l.facebook.com/l.php?u=…&h=…`). Its query names our landing
 * page and is Meta's already, so sending it back to Meta shares nothing. Google's gate is
 * unchanged: it still refuses that referrer.
 */
function isMetaAddress(href: string): boolean {
  try {
    return /(^|\.)(facebook|instagram|threads)\.(com|net)$/.test(new URL(href).hostname);
  } catch {
    return false;
  }
}

/** Keys our own links use for something secret or needed: an address with one is left alone. */
const NEVER_TIDY = /^(code|state|type|id|email|q|plan|billing|mode|reason|session_id|.*token.*|.*secret.*|.*key.*)$/i;

/**
 * The names a Meta ad click arrived with that we did not expect, for `adClickNote`.
 * On `window` because the head boot and the app are two separate builds.
 */
type AdWindow = Window & { __mcAdParams?: string[] };

/**
 * Take parameters we do not know off a Meta ad click's address, so the visit is counted.
 *
 * ⚠️ WHY (2026-12-23). The gate refuses any address carrying a key it does not know, which
 * is right for a token and wrong for an ad: one extra key added by Meta switched both tags
 * off on the landing page, and lost the click id with it. Reproduced on the live site: with
 * `&utm_id=1` the home page sent nothing, then /signup sent a PageView with a browser id and
 * no click id, which is what Events Manager showed for real readers (browser id 100%, click
 * id 25%). A reader who left from the home page was never counted at all.
 *
 * REMOVED rather than allowed: a value nobody has looked at still goes to no one.
 * Only on an address Meta marked, and never when any key looks like one of ours.
 */
export function tidyAdAddress(href: string): { href: string; dropped: string[] } | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  const q = url.searchParams;
  if (!q.has('fbclid') && q.get('utm_source') !== 'meta') return null;
  if (url.pathname.startsWith('/auth')) return null;
  const dropped = [...new Set(q.keys())].filter((k) => !isKnownParam(k));
  if (dropped.length === 0 || dropped.some((k) => NEVER_TIDY.test(k))) return null;
  for (const k of dropped) q.delete(k);
  return { href: `${url.pathname}${url.search}${url.hash}`, dropped };
}

/**
 * What an ad click inside a Meta app arrived with, as NAMES only, or null when it was as
 * expected. The cause above was reproduced, not observed on a real reader; this is what
 * will show which key it really is, or that Meta sent no click id in the address at all.
 */
export function adClickNote(href: string, userAgent: string, dropped: readonly string[]): string | null {
  if (!/FBAN|FB_IAB|FBAV|Instagram/.test(userAgent)) return null;
  let q: URLSearchParams;
  try {
    q = new URL(href).searchParams;
  } catch {
    return null;
  }
  if (!q.has('fbclid') && q.get('utm_source') !== 'meta') return null;
  const names = dropped.map((k) => (/^[\w.-]{1,40}$/.test(k) ? k : 'odd-name')).slice(0, 8);
  if (!q.has('fbclid')) names.push('no-fbclid');
  return names.length ? names.sort().join(',') : null;
}

/** `adClickNote` for this visit. Read once, before the reader's first move. */
export function thisAdClickNote(): string | null {
  if (!metaPixelAllowedHere()) return null;
  return adClickNote(window.location.href, navigator.userAgent, (window as AdWindow).__mcAdParams ?? []);
}

/**
 * OUR copy of the ad click id, in the form Meta documents for a site that builds it
 * itself (`fb.1.<ms>.<fbclid>`), kept 90 days as Meta advises.
 *
 * Events Manager, 2026-12-21: the browser id on 100% of our server events, the click id on
 * NONE of them. ⚠️ The cause for real readers was not observed. Two things were measured:
 * our server refused any id over 400 characters (Meta documents no maximum), and an
 * invented id survives on the live site even when the reader taps on before Meta's script
 * arrives — so "they left too soon" is NOT it. This copy does not depend on Meta's script
 * at all. Whether it worked is a number to read, not to assume: the fbc coverage of
 * CompleteRegistration in Events Manager once real ad clicks arrive.
 * It is a separate name because Meta asks sites not to touch `_fbc`; the server reads
 * `_fbc` first and this only when that is missing or unreadable.
 */
export const OWN_CLICK_COOKIE = '_mc_fbc';

function saveAdClickId(): void {
  const id = new URLSearchParams(window.location.search).get('fbclid');
  if (!id || !/^[A-Za-z0-9_.-]{1,1000}$/.test(id)) return;
  document.cookie = `${OWN_CLICK_COOKIE}=fb.1.${Date.now()}.${id}; path=/; max-age=${90 * 86_400}; samesite=lax; secure`;
}

/** Events recorded before the pixel was installed (same idea as GA's queue). */
const pending: MetaEvent[] = [];

/**
 * Install the pixel. Called once after the page has loaded. Returns false (and does
 * nothing) wherever it must not run, or while this page's address is not shareable —
 * the caller tries again on the next page.
 */
export function installMetaPixel(): boolean {
  if (!metaPixelAllowedHere()) return false;
  const w = window as Window & { fbq?: Fbq; _fbq?: Fbq };
  if (w.fbq) return true;
  const tidy = tidyAdAddress(window.location.href);
  if (tidy) {
    (window as AdWindow).__mcAdParams = tidy.dropped;
    window.history.replaceState(window.history.state, '', tidy.href);
  }
  if (!addressesClean()) return false;
  saveAdClickId();
  // Meta's documented loader, written out: a queue that fbevents.js drains on arrival.
  const f: Fbq = function fbqShim(...args: unknown[]) {
    if (f.callMethod) f.callMethod(...args);
    else f.queue!.push(args);
  };
  f.push = f;
  f.loaded = true;
  f.version = '2.0';
  f.queue = [];
  w.fbq = f;
  w._fbq = f;
  // No automatic scraping of buttons, forms or page metadata. Must come BEFORE init.
  f('set', 'autoConfig', false, META_PIXEL_ID);
  f('init', META_PIXEL_ID);
  f('track', 'PageView');
  for (const e of pending.splice(0)) send(f, e);
  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://connect.facebook.net/en_US/fbevents.js';
  document.head.appendChild(s);
  return true;
}

function send(f: Fbq, e: MetaEvent): void {
  if (e.eventId) f(e.custom ? 'trackCustom' : 'track', e.name, e.params, { eventID: e.eventId });
  else f(e.custom ? 'trackCustom' : 'track', e.name, e.params);
}

/** A page view on a client-side move. Skipped on a page whose address is not shareable. */
export function trackMetaPageView(): void {
  try {
    const f = fbq();
    if (f && addressesClean()) f('track', 'PageView');
  } catch {
    // Advertising measurement must never break the page.
  }
}

/** Called by `track()` in lib/analytics.ts for every event; forwards only the mapped ones. */
export function trackMeta(event: AnalyticsEvent, params: Record<string, unknown>, eventId?: string): void {
  try {
    const mapped = metaEventFor(event, params);
    if (!mapped) return;
    const e: MetaEvent = eventId ? { ...mapped, eventId } : mapped;
    const f = fbq();
    if (f) {
      if (addressesClean()) send(f, e);
      return;
    }
    if (metaPixelAllowedHere() && pending.length < 20) pending.push(e);
  } catch {
    // As above.
  }
}

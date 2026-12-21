import { createHash } from 'node:crypto';

import type Stripe from 'stripe';

import { planAmount } from '@/lib/billing/planAmount';
import { META_PIXEL_ID, metaPixelIdValid, OWN_CLICK_COOKIE } from '@/lib/metaPixel';
import { reportIssue } from '@/lib/observability';
import { PRICE_TABLE } from '@/lib/pricing';
import type { BillingCurrency } from '@/lib/stripe';
import { SITE_ORIGIN } from '@/lib/url';

/**
 * Trials and payments → Meta's Conversions API, from the SERVER (owner decision
 * 2026-11-27, Philippines campaign). The browser pixel cannot see them: they happen
 * at Stripe, after the reader has left our page. This is the same job
 * lib/analyticsServer.ts does for Google, run from the same webhook.
 *
 * ── Which Stripe events ─────────────────────────────────────────────────────────
 *   customer.subscription.created, trialing     → StartTrial
 *   customer.subscription.created, active       → Subscribe   (no trial: paid today)
 *   customer.subscription.updated, trial→active → Subscribe   (the trial converted)
 *   invoice.paid, money > 0                     → Purchase    (with value — revenue)
 * Nothing else: a cancellation or a failed card is not something Meta should optimise
 * an ad towards, and GA already records them.
 *
 * ── Who the event belongs to ───────────────────────────────────────────────────
 * Checkout copies the reader's Meta browser ids (`_fbp`, and `_fbc` when they arrived
 * from an ad) and their browser's user-agent into the subscription's metadata, and
 * Stripe repeats that metadata on every invoice. We add two HASHED identifiers Meta
 * documents for matching: our user id (`external_id`) and, on an invoice, the email
 * Stripe holds (`em`) — SHA-256 of the trimmed lowercase value, as Meta specifies. The
 * plain email never leaves our server. No IP address, no name, no card detail.
 *
 * ── Where it runs ───────────────────────────────────────────────────────────────
 * Live-mode Stripe events only (previews, CI and the owner's test purchases never
 * reach Meta), and only while META_CAPI_TOKEN and NEXT_PUBLIC_META_PIXEL_ID are set.
 * META_TEST_EVENT_CODE, when set, sends to Events Manager's "Test events" tab instead
 * of the real dataset — for checking the setup, then removed.
 * ⚠️ While it is set in production EVERY real registration, trial and payment goes to
 * the test tab and none counts for the ads. Removing the variable is not enough on its
 * own: Vercel reads it at build time and vercel.json's `ignoreCommand` skips a
 * redeploy that changes no code, so the live site keeps the old value until a build
 * with a code change runs (found 2026-12-02, after the sign-up sandbox test).
 */

/** Graph API version. Each lives about two years; bump deliberately, with a test send. */
// v27.0 is the version Meta's own Conversions API examples use (read 2026-11-27).
export const META_GRAPH_VERSION = 'v27.0';

export interface MetaServerEvent {
  event_name: 'StartTrial' | 'Subscribe' | 'Purchase' | 'InitiateCheckout' | 'CompleteRegistration';
  event_time: number;
  event_id: string;
  action_source: 'website' | 'system_generated';
  event_source_url?: string;
  user_data: Record<string, string | string[]>;
  custom_data: Record<string, string | number>;
}

// Meta documents an optional short "appendix" after either value (its parameter builder).
const FBP = /^fb\.\d\.\d{10,16}\.\d{1,20}(?:\.[A-Za-z0-9_-]{1,8})?$/;
// Meta states NO maximum length for a click id. This said 400 until 2026-12-21, sized to
// Stripe's metadata limit, and quietly dropped anything longer; the value is now split
// across metadata keys instead (`clickIdMetadata`), so Stripe's limit no longer decides.
const FBC = /^fb\.\d\.\d{10,16}\.[A-Za-z0-9_.-]{1,1000}$/;
/** Stripe refuses a metadata value over 500 characters, and with it the whole checkout. */
const STRIPE_VALUE_MAX = 500;
const FBC_KEYS = ['meta_fbc', 'meta_fbc_2', 'meta_fbc_3'] as const;

/** A `_fbp` / `_fbc` cookie value, or null when absent or not the shape Meta writes. */
export function metaCookieFrom(cookieHeader: string | null, name: '_fbp' | '_fbc'): string | null {
  const v = rawCookie(cookieHeader, name);
  if (v !== null && (name === '_fbp' ? FBP : FBC).test(v)) return v;
  if (name === '_fbp') return null;
  // Meta's cookie is missing or unreadable: our own copy, saved in <head> on the ad click.
  const own = rawCookie(cookieHeader, OWN_CLICK_COOKIE);
  return own !== null && FBC.test(own) ? own : null;
}

function rawCookie(cookieHeader: string | null, name: string): string | null {
  const m = cookieHeader ? new RegExp(`(?:^|;\\s*)${name}=([^;]+)`).exec(cookieHeader) : null;
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]!);
  } catch {
    return null;
  }
}

/**
 * Meta wrote a click id we could not read: say so, by SHAPE only (length and parts, never
 * the id). A refused id looks exactly like a reader who never clicked an ad, which is why
 * nobody noticed for three weeks.
 */
export function unreadableClickId(cookieHeader: string | null): { length: string; parts: string } | null {
  const v = rawCookie(cookieHeader, '_fbc');
  return v === null || FBC.test(v) ? null : { length: String(v.length), parts: String(v.split('.').length) };
}

/** The click id across as many metadata values as Stripe's 500-character limit needs. */
function clickIdMetadata(fbc: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  FBC_KEYS.forEach((k, i) => {
    const part = fbc?.slice(i * STRIPE_VALUE_MAX, (i + 1) * STRIPE_VALUE_MAX);
    if (part) out[k] = part;
  });
  return out;
}

/**
 * The reader's IP address from the platform's headers, or null. Meta's docs list
 * `client_ip_address` as strongly recommended for matching and say it "must never be
 * hashed". Vercel sets `x-real-ip`; the first `x-forwarded-for` hop is the fallback.
 * Only a well-formed v4/v6 address is kept.
 */
export function clientIpFrom(headers: { get(name: string): string | null }): string | null {
  const raw = headers.get('x-real-ip') ?? headers.get('x-forwarded-for')?.split(',')[0] ?? null;
  const ip = raw?.trim() ?? '';
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(ip)) return ip;
  if (/^[0-9a-f:]{2,39}$/i.test(ip) && ip.includes(':')) return ip;
  return null;
}

/** An ISO-3166 alpha-2 code, lowercased, or null — Meta hashes `country` in that form. */
function countryCode(country: string | null | undefined): string | null {
  const c = country?.trim().toLowerCase() ?? '';
  return /^[a-z]{2}$/.test(c) ? c : null;
}

/**
 * The metadata checkout adds, so Meta can tie a trial back to the ad click. Stripe caps
 * a metadata value at 500 characters, so the user-agent is cut there.
 */
export function metaCheckoutMetadata(
  cookieHeader: string | null,
  userAgent: string | null,
  ip: string | null = null,
  country: string | null = null,
  email: string | null = null,
): Record<string, string> {
  const fbp = metaCookieFrom(cookieHeader, '_fbp');
  const fbc = metaCookieFrom(cookieHeader, '_fbc');
  const ua = userAgent?.trim().slice(0, 500);
  const cc = countryCode(country);
  return {
    ...(fbp ? { meta_fbp: fbp } : {}),
    ...clickIdMetadata(fbc),
    ...(ua ? { meta_ua: ua } : {}),
    ...(ip ? { meta_ip: ip } : {}),
    ...(cc ? { meta_country: cc } : {}),
    // Hashed HERE, so a trial start can be matched by email as a payment already is: the
    // subscription Stripe sends us carries no address.
    ...(email ? { meta_em: metaHash(email) } : {}),
  };
}

/** SHA-256 hex of the normalised value — Meta's required form for `em` and `external_id`. */
export function metaHash(value: string): string {
  return createHash('sha256').update(value.trim().toLowerCase()).digest('hex');
}

const custId = (c: string | { id: string } | null | undefined) => (typeof c === 'string' ? c : c?.id ?? null);

function userData(meta: Record<string, string> | null | undefined, email: string | null | undefined, customer: string | null) {
  const ud: Record<string, string | string[]> = {};
  const userId = meta?.['user_id'];
  // Our user id when checkout recorded it; otherwise the Stripe customer, so the same
  // person is still the same person across their trial and every renewal.
  const external = userId || customer;
  if (external) ud['external_id'] = [metaHash(external)];
  if (email) ud['em'] = [metaHash(email)];
  else if (/^[0-9a-f]{64}$/.test(meta?.['meta_em'] ?? '')) ud['em'] = [meta!['meta_em']!];
  if (meta?.['meta_fbp']) ud['fbp'] = meta['meta_fbp'];
  const fbc = FBC_KEYS.map((k) => meta?.[k] ?? '').join('');
  if (fbc) ud['fbc'] = fbc;
  if (meta?.['meta_ua']) ud['client_user_agent'] = meta['meta_ua'];
  if (meta?.['meta_ip']) ud['client_ip_address'] = meta['meta_ip'];
  const cc = countryCode(meta?.['meta_country']);
  if (cc) ud['country'] = [metaHash(cc)];
  return ud;
}

/** Website when a browser was behind it (we hold its user-agent); otherwise system-generated. */
function source(ud: Record<string, string | string[]>, inBrowser: boolean): Pick<MetaServerEvent, 'action_source' | 'event_source_url'> {
  return inBrowser && ud['client_user_agent']
    ? { action_source: 'website', event_source_url: `${SITE_ORIGIN}/account` }
    : { action_source: 'system_generated' };
}

/** What opening the payment page is worth: the plan's price in the reader's own money. */
export function checkoutValue(currency: BillingCurrency, plan: 'monthly' | 'annual'): Record<string, string | number> {
  return { currency: currency.toUpperCase(), content_name: plan, value: PRICE_TABLE[currency][plan] };
}

function planValue(sub: Stripe.Subscription): Record<string, string | number> {
  const price = sub.items?.data?.[0]?.price;
  const plan = price?.recurring?.interval === 'year' ? 'annual' : price?.recurring?.interval === 'month' ? 'monthly' : 'unknown';
  const out: Record<string, string | number> = { currency: sub.currency.toUpperCase(), content_name: plan };
  const value = planAmount(sub);
  if (value !== null) out['value'] = value;
  return out;
}

/**
 * Pure: which Meta events a Stripe event means. No network, so it is tested directly
 * (e2e/meta-server.spec.ts) against the shapes Stripe sends.
 */
export function metaEventsForStripeEvent(event: Stripe.Event): MetaServerEvent[] {
  if (!event.livemode) return [];
  const base = { event_time: event.created, event_id: event.id };
  switch (event.type) {
    case 'customer.subscription.created': {
      const sub = event.data.object as Stripe.Subscription;
      const name = sub.status === 'trialing' ? 'StartTrial' : sub.status === 'active' ? 'Subscribe' : null;
      if (!name) return [];
      const ud = userData(sub.metadata, null, custId(sub.customer));
      return [{ ...base, event_name: name, ...source(ud, true), user_data: ud, custom_data: planValue(sub) }];
    }
    case 'customer.subscription.updated': {
      const sub = event.data.object as Stripe.Subscription;
      const prev = (event.data.previous_attributes ?? {}) as Partial<Stripe.Subscription>;
      if (!(prev.status === 'trialing' && sub.status === 'active')) return [];
      // The trial ended on its own clock, days after the reader's visit.
      const ud = userData(sub.metadata, null, custId(sub.customer));
      return [{ ...base, event_name: 'Subscribe', ...source(ud, false), user_data: ud, custom_data: planValue(sub) }];
    }
    case 'invoice.paid': {
      const inv = event.data.object as Stripe.Invoice;
      if (!inv.amount_paid) return []; // the $0 invoice a trial opens with
      const meta = inv.parent?.subscription_details?.metadata ?? null;
      const ud = userData(meta, inv.customer_email, custId(inv.customer));
      const first = inv.billing_reason === 'subscription_create';
      return [{
        ...base,
        event_name: 'Purchase',
        // A first payment with no trial is made during the checkout visit; a renewal is not.
        ...source(ud, first),
        user_data: ud,
        custom_data: {
          currency: inv.currency.toUpperCase(),
          value: inv.amount_paid / 100,
          content_name: first ? 'first_payment' : 'renewal',
          ...(inv.id ? { order_id: inv.id } : {}),
        },
      }];
    }
    default:
      return [];
  }
}

/**
 * A browser-side moment sent from the SERVER too (Meta's "redundant setup"): the
 * request that caused it is in hand, so this copy carries the IP, user-agent, cookies
 * and hashed email that make it matchable. `eventId` pairs it with the browser copy
 * where one exists (Meta keeps one of the pair within 48 hours).
 */
export function metaWebsiteEvent(opts: {
  name: 'InitiateCheckout' | 'CompleteRegistration';
  eventId: string;
  sourceUrl: string;
  userId: string;
  email: string | null | undefined;
  cookieHeader: string | null;
  userAgent: string | null;
  ip: string | null;
  country?: string | null;
  customData?: Record<string, string | number>;
  now?: Date;
}): MetaServerEvent {
  const unread = unreadableClickId(opts.cookieHeader);
  if (unread) reportIssue('meta: a click id we could not read', { level: 'warning', tags: unread });
  const meta = { user_id: opts.userId, ...metaCheckoutMetadata(opts.cookieHeader, opts.userAgent, opts.ip, opts.country ?? null) };
  const ud = userData(meta, opts.email, null);
  return {
    event_name: opts.name,
    event_time: Math.floor((opts.now ?? new Date()).getTime() / 1000),
    event_id: opts.eventId,
    action_source: 'website',
    event_source_url: opts.sourceUrl,
    user_data: ud,
    custom_data: opts.customData ?? {},
  };
}

/** Send. Best-effort and bounded like the GA half: Meta must never slow or fail a webhook. */
export async function sendToMeta(events: MetaServerEvent[]): Promise<unknown> {
  const token = process.env['META_CAPI_TOKEN'];
  if (!token || !metaPixelIdValid(META_PIXEL_ID) || events.length === 0) return null;
  const testCode = process.env['META_TEST_EVENT_CODE'];
  try {
    const res = await fetch(`https://graph.facebook.com/${META_GRAPH_VERSION}/${META_PIXEL_ID}/events`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      // The token rides in the BODY, never the URL — a URL is what ends up in logs.
      body: JSON.stringify({ data: events, access_token: token, ...(testCode ? { test_event_code: testCode } : {}) }),
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) {
      reportIssue('meta: Conversions API rejected an event', { level: 'warning', tags: { status: String(res.status) } });
    }
    return res.ok ? await res.json().catch(() => null) : null;
  } catch (err) {
    reportIssue('meta: could not reach the Conversions API', { cause: err, level: 'warning' });
    return null;
  }
}

/** The webhook's one call: map, then send. Never throws. */
export async function reportStripeEventToMeta(event: Stripe.Event): Promise<void> {
  try {
    await sendToMeta(metaEventsForStripeEvent(event));
  } catch (err) {
    reportIssue('meta: could not map a Stripe event', { cause: err, level: 'warning', tags: { eventType: event.type } });
  }
}

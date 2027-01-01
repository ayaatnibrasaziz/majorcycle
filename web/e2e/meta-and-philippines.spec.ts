import { expect, test } from '@playwright/test';
import type Stripe from 'stripe';

import { cleanLocation, isShareableAddress } from '@/lib/analytics';
import { contentSecurityPolicy } from '@/lib/csp';
import { META_CSP, adClickNote, inEuropeanTimeZone, metaEventFor, metaPixelIdValid } from '@/lib/metaPixel';
import {
  META_GRAPH_VERSION,
  clientIpFrom,
  metaCheckoutMetadata,
  metaCookieFrom,
  metaEventsForStripeEvent,
  metaHash,
  metaWebsiteEvent,
  checkoutValue,
  unreadableClickId,
  sendToMeta,
} from '@/lib/metaServer';
import { formErrorReason } from '@/lib/analytics';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  CURRENCY_SYMBOL,
  trialTodayNote,
  trialTodayOnStripe,
  CARD_TIP,
  NO_LINK_CURRENCIES,
  PRICE_TABLE,
  formatCharge,
} from '@/lib/pricing';
import { currencyForCountry } from '@/lib/stripe';
import { withTourMark } from '@/lib/url';
import { SITE } from '@/lib/email/format';
import {
  WELCOME_EXAMPLE,
  WELCOME_TOUR_PATH,
  WELCOME_UTM,
  buildWelcomeEmail,
  welcomeEmailAllowed,
  welcomeLink,
} from '@/lib/email/welcomeEmail';
import { ctaTarget, uiLabel } from '@/components/FunnelTracker';

/**
 * The Philippines launch (owner decisions, 2026-11-27): peso prices, Meta advertising
 * measurement in the browser (lib/metaPixel.ts) and from the Stripe webhook
 * (lib/metaServer.ts), the extra funnel events, and the one welcome email.
 *
 * Pure: no browser, no network, no credentials. What must hold:
 *   - a Filipino reader is priced and charged in pesos, at ₱299 / ₱899;
 *   - Meta hears the milestones and nothing personal: a hashed email at most, never the
 *     address itself, no name, no IP, and nothing at all from test-mode Stripe;
 *   - a Meta ad's landing page is still counted (`fbclid`), yet Google never receives it;
 *   - the pixel's script origin is two paths, never the whole Meta host;
 *   - the welcome email teaches the drawdown chart on one dated example, opens the tour, and can never be sent from a dev
 *     server, a preview or to a test address.
 */

// ── Prices ─────────────────────────────────────────────────────────────────────
test.describe('peso prices', () => {
  test('a Filipino reader is priced in pesos at ₱299 a month and ₱899 a year', () => {
    expect(currencyForCountry('PH')).toBe('php');
    expect(currencyForCountry('ph')).toBe('php');
    expect(PRICE_TABLE.php).toEqual({ monthly: 299, annual: 899 });
    expect(CURRENCY_SYMBOL.php).toBe('₱');
    expect(formatCharge(29900, 'php')).toBe('₱299.00');
    // Control: the other markets are untouched.
    expect(currencyForCountry('AU')).toBe('aud');
    expect(currencyForCountry('CA')).toBe('cad');
    // South Africa (owner, 2026-12-23): about US$5 a month and US$20 a year, in rand.
    expect(currencyForCountry('ZA')).toBe('zar');
    expect(PRICE_TABLE.zar).toEqual({ monthly: 89, annual: 349 });
    expect(formatCharge(34900, 'zar')).toBe('R349.00');
    expect(currencyForCountry('US')).toBe('usd');
    expect(currencyForCountry('NZ')).toBe('usd');
    expect(PRICE_TABLE.usd).toEqual({ monthly: 15, annual: 126 });
  });

  // The card tip is one table (lib/pricing.ts) shown by one component and by Stripe's note
  // under its pay button. No screen may hold a private copy of the words (11c).
  test('the card tip: one table, for peso and rand readers only, on every step before the card', () => {
    const read = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
    const route = read('app/api/checkout/route.ts');
    expect(Object.keys(CARD_TIP).sort()).toEqual(['php', 'zar']);
    expect(CARD_TIP.php?.lead).toMatch(/GCash, Maya/);
    expect(CARD_TIP.zar?.lead).toMatch(/South African card/);
    expect(JSON.stringify(CARD_TIP.zar), 'no Filipino wallet for a South African').not.toMatch(/GCash|Maya/);
    for (const p of ['account/StartTrialModal', 'account/CheckoutQuestion', 'tour/Panels']) {
      const src = read(`components/${p}.tsx`);
      expect(src, `${p} shows the tip`).toMatch(/<CardTip currency=\{/);
      expect(src.includes('online and international payments'), `${p} holds a private copy`).toBe(false);
    }
    expect(route, 'Stripe note reads the table').toMatch(/tip \? \[`\$\{tip\.lead\} \$\{tip\.body\}`\] : \[\]/);
    expect(route, 'and the note is what Stripe is sent').toMatch(/custom_text: \{ submit: \{ message: submitNote \} \}/);
    // No Link button and no pre-ticked mobile-number box for these readers.
    expect([...NO_LINK_CURRENCIES].sort()).toEqual(['php', 'zar']);
    expect(route).toMatch(/NO_LINK_CURRENCIES\.includes\(currency\) \? \{ wallet_options: \{ link: \{ display: 'never'/);
  });
});

// ── The browser pixel ────────────────────────────────────────────────────────────
test.describe('Meta pixel (browser)', () => {
  test('Meta hears the milestones, and nothing else', () => {
    // The registration is sent from the SERVER only, at the first completed sign-in:
    // a browser copy at form submit counted unconfirmed emails as results (2026-12-02).
    expect(metaEventFor('sign_up', { method: 'google' })).toBeNull();
    expect(metaEventFor('sign_up', { method: 'email' })).toBeNull();
    expect(metaEventFor('view_item', { items: [{ item_id: 'AAPL', item_name: 'AAPL', item_category: 'us' }] })).toEqual({
      name: 'ViewContent', custom: false, params: { content_type: 'stock', content_ids: ['AAPL'], content_category: 'us' },
    });
    // Checkout is sent from the SERVER only (the browser leaves for Stripe at once).
    expect(metaEventFor('begin_checkout', { plan: 'annual' })).toBeNull();
    expect(metaEventFor('view_paywall', { feature: 'verdict' })).toEqual({
      name: 'ViewPaywall', custom: true, params: { feature: 'verdict' },
    });
    // The paywall's own details (which example, what opened it) stay with Google.
    expect(metaEventFor('view_paywall', { feature: 'Overall Rating', source: 'lock', example: 'overall' })).toEqual({
      name: 'ViewPaywall', custom: true, params: { feature: 'Overall Rating' },
    });
    // Meta learns that a stock was followed, never which one.
    expect(metaEventFor('watchlist_add', { ticker: 'AAPL', source: 'search' })).toEqual({
      name: 'AddToWishlist', custom: false, params: { content_type: 'stock' },
    });
    expect(metaEventFor('run_screen', { tickers: 50 })).toEqual({ name: 'RunScreen', custom: true, params: { free: 'no' } });
    expect(metaEventFor('run_screen', { tickers: 50, free: true })).toEqual({ name: 'RunScreen', custom: true, params: { free: 'yes' } });
    // Everything else stays in Google Analytics only.
    for (const e of ['login', 'search', 'filter_results', 'read_article', 'select_content', 'generate_lead',
      'account_deletion_requested', 'refer_friend', 'export_results', 'ui_click', 'view_section', 'form_error',
      'check_email', 'select_basket', 'screen_finished', 'free_screen'] as const) {
      expect(metaEventFor(e, {}), e).toBeNull();
    }
  });

  test('a pixel id must look like one, or nothing loads', () => {
    expect(metaPixelIdValid('123456789012345')).toBe(true);
    expect(metaPixelIdValid('1234567890123456')).toBe(true);
    for (const bad of ['', '12345', 'abc', '123456789012345 ', '12345678901234567', '1e14']) {
      expect(metaPixelIdValid(bad), JSON.stringify(bad)).toBe(false);
    }
  });

  test('visitors whose browser is set to a European time zone are left out', () => {
    for (const tz of ['Europe/London', 'Europe/Berlin', 'Europe/Dublin', 'Atlantic/Reykjavik', 'Atlantic/Canary']) {
      expect(inEuropeanTimeZone(tz), tz).toBe(true);
    }
    for (const tz of ['Asia/Manila', 'Australia/Sydney', 'America/Toronto', 'America/New_York', '']) {
      expect(inEuropeanTimeZone(tz), tz).toBe(false);
    }
  });

  test("a Meta ad's landing page is counted, and Google never receives the click id", () => {
    const landing = 'https://www.majorcycle.com/?fbclid=IwAR0abc_DEF-123&utm_source=meta';
    expect(isShareableAddress(landing)).toBe(true);
    expect(cleanLocation(landing)).toBe('https://www.majorcycle.com/?utm_source=meta');
    // Control: the gate still refuses everything it refused before.
    expect(isShareableAddress('https://www.majorcycle.com/auth/confirm?token_hash=abc')).toBe(false);
    expect(isShareableAddress('https://www.majorcycle.com/stocks?q=apple')).toBe(false);
  });

  test('an odd ad click is reported by the NAMES of its keys, and only from a Meta app', () => {
    const app = 'Mozilla/5.0 (Linux; Android 15) Chrome/159.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/591.1;]';
    const ad = 'https://www.majorcycle.com/?utm_source=meta&fbclid=IwAR0secretvalue';
    expect(adClickNote(ad, app, ['utm_id', 'brid'])).toBe('brid,utm_id');
    expect(adClickNote(ad, app, []), 'as expected: nothing to say').toBeNull();
    expect(adClickNote('https://www.majorcycle.com/?utm_source=meta', app, [])).toBe('no-fbclid');
    expect(adClickNote(ad, app, ['a b@c.com']), 'a strange name is never repeated').toBe('odd-name');
    expect(adClickNote(ad, 'facebookexternalhit/1.1', ['utm_id']), "Meta's crawler").toBeNull();
    expect(adClickNote('https://www.majorcycle.com/', app, [])).toBeNull();
  });

  test("the pixel's script is two paths on Meta's host, never the whole host", () => {
    const args = { nonce: 'n', dev: false, supabaseUrl: 'https://example.supabase.co', siteOrigin: 'https://www.majorcycle.com' };
    const policy = contentSecurityPolicy({
      ...args,
      analytics: { script: [...META_CSP.script], connect: [...META_CSP.connect], img: [...META_CSP.img] },
    });
    const dir = (name: string) => policy.split('; ').find((d) => d.startsWith(`${name} `)) ?? '';
    const scripts = dir('script-src').split(' ');
    expect(scripts).toContain('https://connect.facebook.net/en_US/fbevents.js');
    expect(scripts).toContain('https://connect.facebook.net/signals/');
    expect(scripts).not.toContain('https://connect.facebook.net');
    expect(scripts.some((s) => s.includes('*'))).toBe(false);
    expect(dir('img-src')).toContain('https://www.facebook.com');
    expect(dir('connect-src')).toContain('https://www.facebook.com');
    // Meta's script asks the Facebook app for the click id through this scheme.
    expect(dir('connect-src').split(' ')).toContain('properties:');
    expect(dir('script-src'), 'and it may load no code').not.toContain('properties:');
    // Control: without the pixel the policy names no Meta origin at all.
    expect(contentSecurityPolicy(args)).not.toContain('facebook');
  });
});

// ── The server half ──────────────────────────────────────────────────────────────
const FBP = 'fb.1.1764201234567.1234567890';
const FBC = 'fb.1.1764201234567.IwAR0abc_DEF-123';
const UA = 'Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile Safari/537.36';
const META = { user_id: 'uuid-of-user', meta_fbp: FBP, meta_fbc: FBC, meta_ua: UA };
const sub = (over: Record<string, unknown> = {}) => ({
  id: 'sub_1', customer: 'cus_1', status: 'trialing', currency: 'php', metadata: META,
  // As Stripe really sends it: the Price's own currency and amount are the A$ ones.
  items: { data: [{ price: { currency: 'aud', unit_amount: 15900, recurring: { interval: 'year' } } }] }, ...over,
});
const inv = (over: Record<string, unknown> = {}) => ({
  id: 'in_1', customer: 'cus_1', amount_paid: 89900, currency: 'php', billing_reason: 'subscription_cycle',
  customer_email: '  Reader@Example.com ', customer_name: 'A Reader',
  parent: { subscription_details: { subscription: 'sub_1', metadata: META } }, ...over,
});
const ev = (type: string, object: unknown, extra: Record<string, unknown> = {}, livemode = true) =>
  ({ id: 'evt_1', type, created: 1_764_201_234, livemode, data: { object, ...extra } }) as unknown as Stripe.Event;

test.describe('Meta Conversions API (server)', () => {
  test('a trial start is StartTrial, tied to the ad click, from the website', () => {
    const [e, ...rest] = metaEventsForStripeEvent(ev('customer.subscription.created', sub()));
    expect(rest).toEqual([]);
    expect(e).toEqual({
      event_name: 'StartTrial',
      event_time: 1_764_201_234,
      event_id: 'evt_1',
      action_source: 'website',
      event_source_url: 'https://www.majorcycle.com/account',
      user_data: { external_id: [metaHash('uuid-of-user')], fbp: FBP, fbc: FBC, client_user_agent: UA },
      custom_data: { currency: 'PHP', content_name: 'annual', value: 899 },
    });
  });

  test('a paid start, a converted trial, and a payment', () => {
    expect(metaEventsForStripeEvent(ev('customer.subscription.created', sub({ status: 'active' })))[0]?.event_name).toBe('Subscribe');
    const converted = metaEventsForStripeEvent(ev('customer.subscription.updated', sub({ status: 'active' }), { previous_attributes: { status: 'trialing' } }));
    expect(converted).toHaveLength(1);
    expect(converted[0]).toMatchObject({ event_name: 'Subscribe', action_source: 'system_generated' });
    const paid = metaEventsForStripeEvent(ev('invoice.paid', inv()));
    expect(paid[0]).toMatchObject({
      event_name: 'Purchase',
      action_source: 'system_generated',
      custom_data: { currency: 'PHP', value: 899, content_name: 'renewal', order_id: 'in_1' },
    });
    // The email reaches Meta only as Meta's documented hash of the normalised address.
    expect(paid[0]?.user_data['em']).toEqual([metaHash('reader@example.com')]);
    expect(metaHash('  Reader@Example.com ')).toBe(metaHash('reader@example.com'));
    expect(metaHash('reader@example.com')).toMatch(/^[0-9a-f]{64}$/);
  });

  test('nothing personal leaves in plain form, and test mode sends nothing', () => {
    const all = [
      ...metaEventsForStripeEvent(ev('customer.subscription.created', sub())),
      ...metaEventsForStripeEvent(ev('invoice.paid', inv())),
    ];
    const wire = JSON.stringify(all).toLowerCase();
    for (const plain of ['reader@example.com', 'a reader', 'uuid-of-user', 'cus_1']) {
      expect(wire, plain).not.toContain(plain);
    }
    expect(wire).not.toContain('ip_address');
    // Test-mode events (previews, CI, the owner's test purchases) never reach Meta.
    expect(metaEventsForStripeEvent(ev('customer.subscription.created', sub(), {}, false))).toEqual([]);
    expect(metaEventsForStripeEvent(ev('invoice.paid', inv(), {}, false))).toEqual([]);
  });

  test('opening the payment page tells Meta the same price as the trial that follows', () => {
    for (const [cur, row] of Object.entries(PRICE_TABLE)) {
      for (const plan of ['monthly', 'annual'] as const) {
        const opened = checkoutValue(cur as keyof typeof PRICE_TABLE, plan);
        expect(opened, `${cur} ${plan}`).toEqual({ currency: cur.toUpperCase(), content_name: plan, value: row[plan] });
        const [trial] = metaEventsForStripeEvent(ev('customer.subscription.created', sub({
          currency: cur,
          items: { data: [{ price: { currency: 'aud', unit_amount: plan === 'annual' ? 15900 : 1900, recurring: { interval: plan === 'annual' ? 'year' : 'month' } } }] },
        })));
        expect(trial?.custom_data, `${cur} ${plan}`).toEqual(opened);
      }
    }
    // The route is what sends it.
    expect(readFileSync(resolve(__dirname, '../app/api/checkout/route.ts'), 'utf8')).toContain('customData: checkoutValue(currency, plan)');
  });

  test('the events Meta must not hear', () => {
    expect(metaEventsForStripeEvent(ev('invoice.paid', inv({ amount_paid: 0 })))).toEqual([]); // the trial's $0 invoice
    expect(metaEventsForStripeEvent(ev('customer.subscription.created', sub({ status: 'incomplete' })))).toEqual([]);
    expect(metaEventsForStripeEvent(ev('customer.subscription.updated', sub({ status: 'active' }), { previous_attributes: { cancel_at_period_end: true } }))).toEqual([]);
    for (const t of ['customer.subscription.deleted', 'invoice.payment_failed', 'charge.dispute.created', 'invoice.payment_succeeded']) {
      expect(metaEventsForStripeEvent(ev(t, inv())), t).toEqual([]);
    }
  });

  test('a first payment with no trial counts as from the website', () => {
    const [e] = metaEventsForStripeEvent(ev('invoice.paid', inv({ billing_reason: 'subscription_create' })));
    expect(e).toMatchObject({ action_source: 'website', custom_data: { content_name: 'first_payment' } });
  });

  test('cookies are taken only in the shape Meta writes them', () => {
    const header = `_ga=GA1.1.1.1; _fbp=${FBP}; _fbc=${FBC}`;
    expect(metaCookieFrom(header, '_fbp')).toBe(FBP);
    expect(metaCookieFrom(header, '_fbc')).toBe(FBC);
    for (const junk of ['_fbp=hello', '_fbp=fb.1.1.1', '_fbp=fb.1.1764201234567.12<script>', '_fbp=%E0%A4%A']) {
      expect(metaCookieFrom(junk, '_fbp'), junk).toBeNull();
    }
    expect(metaCookieFrom(null, '_fbp')).toBeNull();
    // Meta states no maximum length for a click id, so a long one must SURVIVE — and every
    // value we put in Stripe metadata must fit its 500-character limit, or Stripe refuses
    // the checkout. Both at once: it is split across keys, and comes back whole.
    for (const n of [180, 401, 700, 1000]) {
      const long = `fb.1.1764201234567.${'aB3_-'.repeat(200).slice(0, n)}`;
      expect(metaCookieFrom(`_fbc=${long}`, '_fbc'), `${n}`).toBe(long);
      const md = metaCheckoutMetadata(`_fbc=${long}`, null);
      for (const [k, v] of Object.entries(md)) expect(v.length, k).toBeLessThanOrEqual(500);
      const [e] = metaEventsForStripeEvent(ev('customer.subscription.created', sub({ metadata: { user_id: 'u', ...md } })));
      expect(e?.user_data['fbc'], `${n} through Stripe`).toBe(long);
    }
    // Control: unbounded is not the rule either.
    expect(metaCookieFrom(`_fbc=fb.1.1764201234567.${'a'.repeat(1001)}`, '_fbc')).toBeNull();
    // Meta's documented appendix on either cookie.
    expect(metaCookieFrom(`_fbc=${FBC}.AQYBAQIA`, '_fbc')).toBe(`${FBC}.AQYBAQIA`);
    expect(metaCookieFrom(`_fbp=${FBP}.AQYBAQIA`, '_fbp')).toBe(`${FBP}.AQYBAQIA`);
    // Stripe caps a metadata value at 500 characters.
    const md = metaCheckoutMetadata(header, 'x'.repeat(900));
    expect(md).toEqual({ meta_fbp: FBP, meta_fbc: FBC, meta_ua: 'x'.repeat(500) });
    expect(metaCheckoutMetadata(null, null)).toEqual({});
    expect(metaCheckoutMetadata(null, null, '203.0.113.7', 'PH')).toEqual({ meta_ip: '203.0.113.7', meta_country: 'ph' });
    expect(metaCheckoutMetadata(null, null, null, 'Philippines')).toEqual({});
  });

  test("our own copy of the click id stands in only when Meta's is missing or unreadable", () => {
    const own = 'fb.1.1764201234999.IwOWN_copy';
    expect(metaCookieFrom(`_fbp=${FBP}; _mc_fbc=${own}`, '_fbc')).toBe(own);
    expect(metaCookieFrom(`_fbc=nonsense; _mc_fbc=${own}`, '_fbc')).toBe(own);
    expect(metaCookieFrom(`_mc_fbc=${own}; _fbc=${FBC}`, '_fbc')).toBe(FBC);
    expect(metaCookieFrom(`_mc_fbc=${own}`, '_fbp')).toBeNull();
    // An id Meta wrote and we cannot read is reported by its shape, never its value.
    expect(unreadableClickId('_fbc=fb.1.abc.SECRET')).toEqual({ length: '15', parts: '4' });
    expect(unreadableClickId(`_fbc=${FBC}`)).toBeNull();
    expect(unreadableClickId(`_mc_fbc=${own}`)).toBeNull();
  });

  test('a trial start carries the hashed email, through Stripe, and never the address', () => {
    const md = metaCheckoutMetadata(null, null, null, null, ' Reader@Example.com ');
    expect(md).toEqual({ meta_em: metaHash('reader@example.com') });
    const [e] = metaEventsForStripeEvent(ev('customer.subscription.created', sub({ metadata: { user_id: 'u', ...md } })));
    expect(e).toMatchObject({ event_name: 'StartTrial', user_data: { em: [metaHash('reader@example.com')] } });
    const [bad] = metaEventsForStripeEvent(ev('customer.subscription.created', sub({ metadata: { user_id: 'u', meta_em: 'reader@example.com' } })));
    expect(bad?.user_data['em']).toBeUndefined();
  });

  test('the IP is read from the platform header, and only a real address is kept', () => {
    const h = (o: Record<string, string>) => ({ get: (k: string) => o[k] ?? null });
    expect(clientIpFrom(h({ 'x-real-ip': '203.0.113.7' }))).toBe('203.0.113.7');
    expect(clientIpFrom(h({ 'x-forwarded-for': '198.51.100.2, 10.0.0.1' }))).toBe('198.51.100.2');
    expect(clientIpFrom(h({ 'x-real-ip': '2001:db8::1' }))).toBe('2001:db8::1');
    for (const bad of ['', 'not-an-ip', '1.2.3', '<script>']) {
      expect(clientIpFrom(h({ 'x-real-ip': bad })), bad).toBeNull();
    }
  });

  test('a server copy of a browser moment carries everything Meta matches on', () => {
    const e = metaWebsiteEvent({
      name: 'CompleteRegistration', eventId: 'reg_uuid-of-user', sourceUrl: 'https://www.majorcycle.com/stocks',
      userId: 'uuid-of-user', email: 'Reader@Example.com', cookieHeader: `_fbp=${FBP}; _fbc=${FBC}`,
      userAgent: UA, ip: '203.0.113.7', country: 'PH', now: new Date(1_764_201_234_000),
    });
    expect(e).toEqual({
      event_name: 'CompleteRegistration', event_time: 1_764_201_234, event_id: 'reg_uuid-of-user',
      action_source: 'website', event_source_url: 'https://www.majorcycle.com/stocks',
      user_data: {
        external_id: [metaHash('uuid-of-user')], em: [metaHash('reader@example.com')], fbp: FBP, fbc: FBC,
        client_user_agent: UA, client_ip_address: '203.0.113.7', country: [metaHash('ph')],
      },
      custom_data: {},
    });
    // Meta: the IP "must never be hashed"; the email and country always are.
    expect(JSON.stringify(e).toLowerCase()).not.toContain('reader@example.com');
  });

  test('the Graph API version is the one Meta documents', () => {
    expect(META_GRAPH_VERSION).toBe('v27.0');
  });

  test('with no token configured, nothing is sent', async () => {
    const realFetch = globalThis.fetch;
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      return new Response('{}');
    }) as typeof fetch;
    try {
      delete process.env['META_CAPI_TOKEN'];
      await sendToMeta(metaEventsForStripeEvent(ev('invoice.paid', inv())));
    } finally {
      globalThis.fetch = realFetch;
    }
    expect(calls).toBe(0);
  });
});

// ── Funnel ───────────────────────────────────────────────────────────────────────
test.describe('funnel: labels and form errors never carry a reader’s data', () => {
  test('a button label is our copy; an email or a long number is dropped', () => {
    expect(uiLabel('  Start 7-day   free trial ')).toBe('Start 7-day free trial');
    expect(uiLabel('maria@gmail.com')).toBeNull();
    expect(uiLabel('Account maria@gmail.com')).toBeNull();
    expect(uiLabel('Card 4242424242424242')).toBeNull();
    expect(uiLabel('')).toBeNull();
    expect(uiLabel('x'.repeat(90))).toHaveLength(60);
    // Control: a ticker and a year are fine.
    expect(uiLabel('AAPL 2026')).toBe('AAPL 2026');
  });

  test('a form error is our message, or "other"', () => {
    expect(formErrorReason('Incorrect email or password.')).toBe('Incorrect email or password.');
    expect(formErrorReason('User maria@gmail.com already exists')).toBe('other');
    expect(formErrorReason('')).toBe('other');
  });
});

test.describe('funnel: which links count as a call to action', () => {
  test('sign-up, sign-in and pricing on this site, and nothing else', () => {
    const o = 'https://www.majorcycle.com';
    expect(ctaTarget('/signup', o)).toBe('signup');
    expect(ctaTarget('/signup?plan=annual', o)).toBe('signup');
    expect(ctaTarget('/login', o)).toBe('login');
    expect(ctaTarget('https://www.majorcycle.com/pricing', o)).toBe('pricing');
    for (const href of ['/learn', '/stocks/us/AAPL', 'https://evil.com/signup', 'mailto:x@y.z', '']) {
      expect(ctaTarget(href, o), href).toBeNull();
    }
  });
});

// ── The welcome email ────────────────────────────────────────────────────────────
test.describe('the one welcome email', () => {
  // Owner, 2026-12-20: the welcome email teaches the tour's idea on one dated example
  // and ends on a button that opens the tour. Every figure is read from WELCOME_EXAMPLE,
  // so a figure in the prose can never disagree with the table (CLAUDE.md 11c-v).
  test('it states the example from one constant, in both halves, and opens the tour', () => {
    const { subject, bodyHtml, text } = buildWelcomeEmail('Maria');
    const x = WELCOME_EXAMPLE;
    const figures = [
      `${Math.abs(x.todayPct).toFixed(1)}%`,
      `${Math.abs(x.typicalPct).toFixed(1)}%`,
      `${Math.abs(x.deepestPct).toFixed(1)}%`,
      `+${x.typicalRisePct}%`,
      `${x.label} ${x.rating}`,
      x.asOf,
      x.name,
    ];
    for (const f of figures) {
      expect(bodyHtml, `html: ${f}`).toContain(f);
      expect(text, `text: ${f}`).toContain(f);
    }
    // Control: the check is value-sensitive, not merely finding a digit.
    expect(text).not.toContain(`${(Math.abs(x.todayPct) + 0.1).toFixed(1)}% below its high`);
    expect(subject.toLowerCase()).toContain('beat the market');
    // The owner's caution, in both halves.
    for (const half of [bodyHtml, text]) {
      expect(half).toMatch(/Only buy what you know|ONLY BUY WHAT YOU KNOW/);
      expect(half).toContain('Do your own research');
    }
    // The button opens the tour: /run, campaign tags, then #tour last.
    const tour = new RegExp(`${SITE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/run\\?[^\\s"#]*utm_content=tour[^\\s"#]*#tour`);
    expect(text).toMatch(tour);
    expect(bodyHtml.replace(/&amp;/g, '&')).toMatch(tour);
    expect(WELCOME_TOUR_PATH).toBe('/run#tour');
    // Both pictures are referenced and exist in /public, where an email client fetches them.
    for (const file of ['email-drawdown.png', 'email-profit.png']) {
      expect(bodyHtml).toContain(`${SITE}/${file}`);
      expect(readFileSync(resolve(__dirname, '..', 'public', file)).length).toBeGreaterThan(10_000);
    }
    expect(text).toContain(`${SITE}/account`);
    expect(text).toContain('not financial advice');
    expect(text).toContain(`${SITE}/contact`);
    // noreply@ is unmonitored: the email must never ask for a reply.
    expect(text.toLowerCase()).not.toMatch(/reply to this|just reply|hit reply/);
  });

  test('signing in keeps the tour mark, and only that mark', () => {
    expect(withTourMark('/run', '#tour')).toBe('/run#tour');
    expect(withTourMark('/run', '')).toBe('/run');
    expect(withTourMark('/run', '#other')).toBe('/run');
    expect(withTourMark('/stocks/us/AAPL#cycle', '#tour')).toBe('/stocks/us/AAPL#cycle');
  });

  // Measuring (owner, 2026-12-03): every link the reader can follow carries the campaign
  // tags, in BOTH halves, and every tagged address still passes Analytics' own gate —
  // a tag the gate refused would switch Analytics OFF on exactly the visit we want.
  test('every link is tagged as the welcome email, and Analytics still loads on it', () => {
    const { bodyHtml, text } = buildWelcomeEmail('Maria');
    const links = (s: string) =>
      [...s.matchAll(/https?:\/\/[^\s"'<>)]+/g)]
        .map((m) => m[0].replace(/&amp;/g, '&').replace(/[.,]$/, ''))
        .filter((u) => !/\/email-[a-z]+\.png$/.test(u));
    for (const [half, body] of [['html', bodyHtml], ['text', text]] as const) {
      const found = links(body);
      // Control: the tour, the trial and the contact page — not an empty sweep.
      expect(found.length, `${half}: links found`).toBeGreaterThanOrEqual(3);
      for (const u of found) {
        const q = new URL(u).searchParams;
        expect(q.get('utm_source'), `${half}: ${u}`).toBe(WELCOME_UTM.utm_source);
        expect(q.get('utm_medium'), `${half}: ${u}`).toBe(WELCOME_UTM.utm_medium);
        expect(q.get('utm_campaign'), `${half}: ${u}`).toBe(WELCOME_UTM.utm_campaign);
        expect(q.get('utm_content'), `${half}: ${u}`).toBeTruthy();
        expect(isShareableAddress(u), `${half}: Analytics gate refuses ${u}`).toBe(true);
      }
    }
    expect(welcomeLink(`${SITE}/account`, 'trial')).toContain('utm_content=trial');
    // Control on the gate itself: a non-utm query is still refused.
    expect(isShareableAddress(`${SITE}/account?token=abc`)).toBe(false);
  });

  test('it sends only from production, and never to a test address', () => {
    expect(welcomeEmailAllowed('production', 'maria@gmail.com')).toBe(true);
    for (const env of [undefined, 'preview', 'development']) {
      expect(welcomeEmailAllowed(env, 'maria@gmail.com'), String(env)).toBe(false);
    }
    for (const addr of ['x@example.com', 'x@sub.example.org', 'a@foo.test', 'b@bar.invalid', 'c@dev.localhost']) {
      expect(welcomeEmailAllowed('production', addr), addr).toBe(false);
    }
    // Control: lookalikes are real addresses.
    expect(welcomeEmailAllowed('production', 'x@myexample.com')).toBe(true);
    expect(welcomeEmailAllowed('production', 'x@testing.com')).toBe(true);
  });
});

test.describe('what a trial costs today', () => {
  test("nothing now, then the plan price seven days on, in the reader's money", () => {
    const now = new Date(2026, 11, 27, 12);
    const month = trialTodayNote('php', 'monthly', now);
    expect(month.lead).toBe('You pay ₱0 today,');
    expect(month.body).toContain(`₱${PRICE_TABLE.php.monthly} on 3 January`);
    expect(trialTodayNote('php', 'annual', now).body).toContain(`₱${PRICE_TABLE.php.annual} on`);
    expect(trialTodayNote('aud', 'monthly', now).body).toContain(`A$${PRICE_TABLE.aud.monthly} on`);
    expect(trialTodayOnStripe('aud')).toContain('You pay A$0 today.');
  });

  test('a reader whose trial is used is never promised a free day', () => {
    const read = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
    expect(read('app/api/checkout/route.ts')).toMatch(/grantTrial \? \[trialTodayOnStripe\(currency\)\] : \[\]/);
    expect(read('components/account/StartTrialModal.tsx')).toMatch(/\{!trialUsed && \(\s*<p\s+data-testid="trial-today"/);
    expect(read('components/tour/Panels.tsx')).toMatch(/!trialUsed && currency \? trialTodayNote/);
  });
});

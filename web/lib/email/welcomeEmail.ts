import { sendBrandEmail } from '@/lib/email/send';
import { SITE, FONT, escapeHtml, p, muted, button, greetingHtml, greetingText } from '@/lib/email/format';
import { FREE_SCREENER_RUNS } from '@/lib/freeRuns';
import { TRIAL_PERIOD_DAYS } from '@/lib/stripe';

/**
 * The ONE welcome email: sent once, the day after a reader's first sign-in.
 *
 * Owner, 2026-12-20: people were skipping the onboarding tour, so the email now teaches
 * the same idea in a few words, with pictures, and ends on a button that opens the tour.
 * "Beat the market" is the owner's wording, by decision. The idea in three steps: find
 * companies rated High Conviction, wait until the drawdown chart shows them on sale
 * against their own history, then weigh the risk against the reward — and only ever buy
 * what you know (owner's words, also 2026-12-20).
 *
 * ⚠️ The worked example is FROZEN, and dated in the email itself. Every figure the prose,
 * the table and the footnote state comes from `WELCOME_EXAMPLE`, and the two pictures
 * (public/email-drawdown.png, public/email-profit.png) are the same stock on the same
 * day. Changing the example means changing all three together (CLAUDE.md 11c-v, 11k).
 *
 * Triggered by `acknowledgeDisclaimer` — the write-once first-login record — so it can
 * only be scheduled once per account. The Resend idempotency key is the user id as a
 * second guard. noreply@ is unmonitored, so the email invites questions through
 * /contact, never a reply.
 */

/** The worked example: NVIDIA, long horizon, as rated on MajorCycle on 20 Dec 2026. */
export const WELCOME_EXAMPLE = {
  ticker: 'NVDA',
  name: 'NVIDIA',
  rating: 87,
  label: 'High Conviction',
  health: 96,
  healthWord: 'Healthy',
  todayPct: -41.9,
  typicalPct: -38.1,
  deepestPct: -89.9,
  typicalRisePct: 452,
  asOf: '20 December 2026',
} as const;

/** Sent this long after the first sign-in, so it never lands on top of the confirmation email. */
export const WELCOME_DELAY_HOURS = 24;

/** Opens the onboarding tour on arrival (components/tour/TourHost.tsx reads it). */
export const WELCOME_TOUR_PATH = '/run#tour';

/**
 * Campaign tags on every link (owner, 2026-12-03: "Measuring is approved"). Without
 * them a reader who comes back from this email is counted as "direct", so we could not
 * tell whether the email brings anyone back. utm_* is the only query the Analytics
 * gate lets through (lib/analytics.ts), so the tag still loads on these addresses.
 * `utm_content` names which link was used. A `#hash` goes after the query, where a
 * browser expects it. Pure and exported so the test reads the same rule.
 */
export const WELCOME_UTM = { utm_source: 'welcome_email', utm_medium: 'email', utm_campaign: 'welcome' } as const;
export function welcomeLink(url: string, content: string): string {
  const [base, hash] = url.split('#');
  const q = new URLSearchParams({ ...WELCOME_UTM, utm_content: content });
  return `${base}?${q.toString()}${hash ? `#${hash}` : ''}`;
}

const htmlHref = (url: string) => url.replace(/&/g, '&amp;');
const link = (href: string, label: string) =>
  `<a href="${href}" style="color:#1E5CB3;text-decoration:underline;">${escapeHtml(label)}</a>`;
const heading = (t: string) =>
  `<p style="margin:22px 0 8px;font-family:${FONT};font-size:16px;font-weight:700;color:#1A3A6E;">${escapeHtml(t)}</p>`;
const picture = (file: string, alt: string) =>
  `<img src="${SITE}/${file}" alt="${escapeHtml(alt)}" width="552" style="display:block;width:100%;max-width:552px;height:auto;border:1px solid #e2e8f0;border-radius:10px;margin:6px 0 12px;">`;
const bullets = (items: string[]) =>
  `<ul style="margin:0 0 14px;padding-left:20px;font-family:${FONT};font-size:14.5px;line-height:1.65;color:#0f1923;">` +
  items.map((i) => `<li style="margin:0 0 6px;">${i}</li>`).join('') +
  '</ul>';
/** −41.9%: a true minus sign, one decimal, as the product prints it. */
const pct = (n: number) => `${n < 0 ? '\u2212' : '+'}${Math.abs(n).toFixed(1)}%`;

export interface WelcomeEmail {
  subject: string;
  heading: string;
  preheader: string;
  bodyHtml: string;
  text: string;
}

/** Pure: the email's content. Rendered by e2e/email-render.spec.ts without sending anything. */
export function buildWelcomeEmail(name: string | null): WelcomeEmail {
  const x = WELCOME_EXAMPLE;
  const days = `${TRIAL_PERIOD_DAYS} days`;
  const tour = welcomeLink(`${SITE}${WELCOME_TOUR_PATH}`, 'tour');
  const trial = welcomeLink(`${SITE}/account`, 'trial');
  const contact = welcomeLink(`${SITE}/contact`, 'contact');
  const rise = `+${x.typicalRisePct}%`;

  const cell = `padding:8px 10px;border-bottom:1px solid #e2e8f0;font-family:${FONT};font-size:13px;`;
  const head = ['Company', 'Rating', 'Finances', "Today's fall", 'Typical fall', 'Deepest fall'];
  const table =
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;margin:4px 0 14px;border:1px solid #e2e8f0;">` +
    `<tr style="background:#f1f5f9;">${head.map((c) => `<td style="${cell}font-weight:700;color:#475569;">${c}</td>`).join('')}</tr>` +
    `<tr><td style="${cell}"><strong>${x.ticker}</strong><br><span style="color:#64748b;">${x.name}</span></td>` +
    `<td style="${cell}"><span style="background:#e6f4ea;color:#14532d;padding:2px 8px;border-radius:999px;font-weight:700;white-space:nowrap;">${x.label} ${x.rating}</span></td>` +
    `<td style="${cell}">${x.health} · ${x.healthWord}</td>` +
    `<td style="${cell}color:#b91c1c;font-weight:700;">${pct(x.todayPct)}</td>` +
    `<td style="${cell}">${pct(x.typicalPct)}</td><td style="${cell}">${pct(x.deepestPct)}</td></tr></table>`;

  const INTRO =
    'Most people lose money in shares the same way: they buy good companies at the wrong time.';
  const INTRO_2 =
    'Find strong companies when they are on sale, and hold them for the long run. MajorCycle is built to help you do exactly that, in three steps.';
  const S1 = `Run a free screen and keep ${x.label}. These are the companies our analysis rates highest: healthy finances and a sensible price.`;
  const S2 = 'Open the stock and look at its Drawdown chart. It shows how far the price is below its last high, for every year we have.';
  const LINE = `The blue line is the fall from the last high. Today ${x.name} is ${Math.abs(x.todayPct).toFixed(1)}% below its high.`;
  const AVG = `Avg is its typical fall: ${pct(x.typicalPct)}. Most dips have stopped around here.`;
  const LOW = `Low is the lower bound, its deepest fall so far: ${pct(x.deepestPct)}.`;
  const SALE = `When a ${x.label} company sits below its typical fall, it is on sale compared with its own history.`;
  const RISK = 'how much further could it fall to reach its Low, and could you sit through that?';
  const ODDS = 'count how often it has fallen this far before. Rare falls are rare for a reason.';
  const REWARD = `press Profit to see how far it has risen after a low. For ${x.name} the typical rise after a low is ${rise}.`;
  const IDEA = 'beaten-down stocks you have high conviction in, with strong finances, held for the long term.';
  const KNOW_1 = `Don't invest in a company you don't know, or that you don't have high conviction in yourself, even when our rating says ${x.label}. Do your own research, and invest only when you are happy with what you find.`;
  const KNOW_2 = "MajorCycle shows you how big the discount is, measured against benchmarks from the stock's own history: its typical fall, its deepest fall and its typical recovery. Other tools don't show you that.";
  const TOUR_LINE = `The tour shows all of this on your own screen. You get ${FREE_SCREENER_RUNS} free screens. When you want every rating and unlimited screens, try it free for ${days}`;
  const FOOT = `Example figures for ${x.name} (${x.ticker}) as of ${x.asOf}, shown to explain the charts, not as a tip. Past falls do not predict future ones. MajorCycle is educational analysis, not financial advice.`;

  const bodyHtml = [
    greetingHtml(name),
    p(`${escapeHtml(INTRO)} <strong>The way to beat the market is the opposite.</strong> ${escapeHtml(INTRO_2)}`),
    heading('1 · Find companies you can trust'),
    p(escapeHtml(S1).replace(x.label, `<strong>${x.label}</strong>`)),
    table,
    heading('2 · Wait for the sale'),
    p(escapeHtml(S2).replace('Drawdown', '<strong>Drawdown</strong>')),
    picture('email-drawdown.png', `Drawdown chart for ${x.name}, with its typical fall and its deepest fall marked`),
    bullets([LINE, AVG, LOW].map((b) => escapeHtml(b).replace(/^(The blue line|Avg|Low)/, '<strong>$1</strong>'))),
    p(escapeHtml(SALE)),
    heading('3 · Weigh the risk against the reward'),
    p('The pattern tells you three things before you put a dollar in:'),
    bullets([
      `<strong>Your risk tolerance:</strong> ${escapeHtml(RISK)}`,
      `<strong>The odds:</strong> ${escapeHtml(ODDS)}`,
      `<strong>The reward:</strong> ${escapeHtml(REWARD).replace('Profit', '<strong>Profit</strong>')}`,
    ]),
    picture('email-profit.png', `Profit chart for ${x.name}, showing its typical rise after a low`),
    p(`That is the whole idea: <strong>${escapeHtml(IDEA)}</strong> An affordable tool for everyday investors who want an edge.`),
    heading('Only buy what you know'),
    p(escapeHtml(KNOW_1)),
    p(escapeHtml(KNOW_2)),
    button('Take the 2-minute tour', htmlHref(tour)),
    p(
      `${escapeHtml(TOUR_LINE).replace(`${FREE_SCREENER_RUNS} free screens`, `<strong>${FREE_SCREENER_RUNS} free screens</strong>`).replace(`try it free for ${days}`, link(htmlHref(trial), `try it free for ${days}`))}.`,
    ),
    muted(`${escapeHtml(FOOT)} Questions? ${link(htmlHref(contact), 'majorcycle.com/contact')}`),
  ].join('\n');

  const text =
    `${greetingText(name)}\n\n` +
    `${INTRO} The way to beat the market is the opposite. ${INTRO_2}\n\n` +
    `1. FIND COMPANIES YOU CAN TRUST\n${S1}\n` +
    `Example: ${x.ticker} (${x.name}) · ${x.label} ${x.rating} · Finances ${x.health} ${x.healthWord} · ` +
    `today ${pct(x.todayPct)} · typical fall ${pct(x.typicalPct)} · deepest fall ${pct(x.deepestPct)}\n\n` +
    `2. WAIT FOR THE SALE\n${S2}\n- ${LINE}\n- ${AVG}\n- ${LOW}\n${SALE}\n\n` +
    `3. WEIGH THE RISK AGAINST THE REWARD\n- Your risk tolerance: ${RISK}\n- The odds: ${ODDS}\n- The reward: ${REWARD}\n\n` +
    `That is the whole idea: ${IDEA}\n\n` +
    `ONLY BUY WHAT YOU KNOW\n${KNOW_1}\n${KNOW_2}\n\n` +
    `Take the 2-minute tour: ${tour}\n\n` +
    `${TOUR_LINE}: ${trial}\n\n` +
    `${FOOT} Questions? Get in touch at ${contact}`;

  return {
    subject: 'How to beat the market with MajorCycle',
    heading: 'How to beat the market with MajorCycle',
    preheader: 'Find strong companies when they are on sale, in 3 steps.',
    bodyHtml,
    text,
  };
}

/** Reserved test domains (RFC 2606/6761): nothing real ever lives there. */
const RESERVED_DOMAIN = /@(?:[^@]+\.)?(?:example\.(?:com|net|org)|[^@]+\.(?:test|example|invalid|localhost))$/i;

/** Pure: may this deploy send the welcome email to this address? */
export function welcomeEmailAllowed(vercelEnv: string | undefined, to: string): boolean {
  return vercelEnv === 'production' && !RESERVED_DOMAIN.test(to.trim());
}

/** Schedule the welcome email for tomorrow. Never throws (sendBrandEmail does not). */
export async function sendWelcomeEmail(opts: {
  to: string;
  name: string | null;
  userId: string;
  now?: Date;
}): Promise<boolean> {
  // Production only. The e2e suite signs up throwaway `@example.com` accounts and
  // presses the first-login button; scheduling real mail to them from a dev server or
  // a preview would bounce, and bounces cost the sending domain its reputation.
  if (!welcomeEmailAllowed(process.env['VERCEL_ENV'], opts.to)) return false;
  const email = buildWelcomeEmail(opts.name);
  const when = new Date((opts.now ?? new Date()).getTime() + WELCOME_DELAY_HOURS * 3_600_000);
  return sendBrandEmail({
    to: opts.to,
    ...email,
    idempotencyKey: `welcome:${opts.userId}`,
    scheduledAt: when.toISOString(),
  });
}

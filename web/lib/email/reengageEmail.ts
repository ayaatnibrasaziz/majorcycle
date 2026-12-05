import { escapeHtml, p, muted, button, greetingHtml, greetingText } from '@/lib/email/format';
import { FREE_SCREENER_RUNS } from '@/lib/freeRuns';
import { ALL_BASKET } from '@/lib/baskets';
import { SITE_ORIGIN } from '@/lib/url';

/**
 * The LIVE origin, never `SITE` from format.ts: that one follows NEXT_PUBLIC_SITE_URL,
 * which is `http://localhost:3000` on the machine this one-off is sent from. The first
 * scheduling (2026-12-06) carried localhost links and had to be cancelled.
 */
const SITE = SITE_ORIGIN;

/**
 * The ONE re-engagement email (owner decision 2026-12-05): sent once, by hand, to the
 * accounts that existed BEFORE the free screens went live (PR #176, merged 2026-12-05
 * 01:45 UTC). Anyone who signs up after that already meets the free screens on their
 * first visit and gets the welcome email instead.
 *
 * Why: nobody who signed up from the Philippines ads came back, and none had ever run
 * the screener, because until that batch it was paid only. The free screens are the
 * reason to come back.
 *
 * The number of free screens and the basket's name are READ from the product, never
 * typed here (11c: a sentence stating a constant is a copy of it). noreply@ is
 * unmonitored, so feedback goes to /contact, never a reply.
 */

/** The moment the free screens went live; only accounts created before it are sent this. */
export const REENGAGE_CUTOFF = '2026-12-05T01:45:56Z';

/**
 * Campaign tags on every link, so Analytics can follow a reader from this email to a
 * free screen (memory: project-reengagement-email). Same shape as WELCOME_UTM.
 */
export const REENGAGE_UTM = { utm_source: 'reengage_email', utm_medium: 'email', utm_campaign: 'free_screens' } as const;
export function reengageLink(url: string, content: string): string {
  const q = new URLSearchParams({ ...REENGAGE_UTM, utm_content: content });
  return `${url}?${q.toString()}`;
}
const htmlHref = (url: string) => url.replace(/&/g, '&amp;');
const link = (href: string, label: string) =>
  `<a href="${href}" style="color:#1E5CB3;text-decoration:underline;">${escapeHtml(label)}</a>`;

/**
 * The greeting uses the FIRST name only, capitalised (owner, 2026-12-06): readers typed
 * their names in every case ("ronald corgos"), and a full name reads like a form letter.
 */
export function firstName(displayName: string | null | undefined): string | null {
  const first = displayName?.trim().split(/\s+/)[0];
  if (!first) return null;
  return first.charAt(0).toLocaleUpperCase('en') + first.slice(1);
}

export interface ReengageEmail {
  subject: string;
  heading: string;
  preheader: string;
  bodyHtml: string;
  text: string;
}

/** Pure: the email's content. Nothing is sent from here. */
export function buildReengageEmail(name: string | null): ReengageEmail {
  const n = FREE_SCREENER_RUNS;
  const all = ALL_BASKET.label;
  const run = reengageLink(`${SITE}/run`, 'run');
  const contact = reengageLink(`${SITE}/contact`, 'feedback');
  const optOut = reengageLink(`${SITE}/contact`, 'opt_out');

  const intro =
    `You signed up to MajorCycle a little while ago, so here's a quick note about something new: ` +
    `your account now comes with ${n} free screens.`;
  const what =
    'A screen is the part of MajorCycle that does the heavy lifting. You pick a group of companies, ' +
    'and it checks every one of them three ways (how healthy the business is, how far the price has ' +
    'fallen against how far it usually falls, and how well it has bounced back before), scores each ' +
    'out of 100 and ranks the list. You start from a shortlist instead of a blank search box.';
  const steps = [
    'Open the screener.',
    `Choose "${all}" to check every company we cover, or pick one market such as the ASX 200 or the S&P 500.`,
    'Press Run. In a minute or two you will have the whole list, ranked.',
  ];
  const terms =
    `There's no card to enter and nothing to cancel. The ${n} screens don't expire, and a screen ` +
    `that finds nothing isn't counted.`;
  const ask =
    "We'd really like to hear what you think: what was useful, what was confusing, and what's missing. " +
    'We read every message.';

  const first = firstName(name);
  const bodyHtml = [
    greetingHtml(first),
    p(escapeHtml(intro)),
    p(escapeHtml(what)),
    p('<strong>How to run one</strong>'),
    `<ol style="margin:0 0 14px;padding-left:20px;font-size:14.5px;line-height:1.65;color:#0f1923;">${steps
      .map((s) => `<li style="margin:0 0 6px;">${escapeHtml(s)}</li>`)
      .join('')}</ol>`,
    button('Run a free screen', htmlHref(run)),
    p(escapeHtml(terms)),
    p(`${escapeHtml(ask)} ${link(htmlHref(contact), 'Tell us at majorcycle.com/contact')}.`),
    muted(
      'This is a one-off email about your MajorCycle account. MajorCycle is educational analysis, ' +
        `not financial advice. If you'd rather not hear from us about new features, ` +
        `${link(htmlHref(optOut), 'let us know')} and we won't email you about them again.`,
    ),
  ].join('\n');

  const text =
    `${greetingText(first)}\n\n${intro}\n\n${what}\n\n` +
    `HOW TO RUN ONE\n${steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n\n` +
    `Run a free screen: ${run}\n\n${terms}\n\n` +
    `${ask} Tell us at ${contact}\n\n` +
    'This is a one-off email about your MajorCycle account. MajorCycle is educational analysis, ' +
    `not financial advice. If you'd rather not hear from us about new features, let us know at ${optOut} ` +
    "and we won't email you about them again.";

  return {
    subject: `Your ${n} free screens on MajorCycle`,
    heading: `${n} free screens, ready when you are`,
    preheader: 'Rank a whole market in one go. No card needed.',
    bodyHtml,
    text,
  };
}

/**
 * The one-off re-engagement email (lib/email/reengageEmail.ts), sent by hand on
 * 2026-12-06. Pure: renders it, sends nothing.
 *
 * Its first scheduling carried `http://localhost:3000` links, because the shared `SITE`
 * follows NEXT_PUBLIC_SITE_URL and the email was sent from a developer's machine. It
 * was cancelled before anything went out. The first test holds the line: every link
 * points at the live site WHATEVER this process's environment says.
 */
import { expect, test } from '@playwright/test';

import { FREE_SCREENER_RUNS } from '@/lib/freeRuns';
import { ALL_BASKET } from '@/lib/baskets';
import { renderBrandEmail } from '@/lib/email/brandEmail';
import { REENGAGE_UTM, buildReengageEmail, firstName } from '@/lib/email/reengageEmail';

const LIVE = 'https://www.majorcycle.com/';
const links = (s: string) => [...s.matchAll(/https?:\/\/[^\s"'<>)]+/g)].map((m) => m[0].replace(/&amp;/g, '&'));

test.describe('the re-engagement email', () => {
  const e = buildReengageEmail('ronald corgos');
  const html = renderBrandEmail({ heading: e.heading, bodyHtml: e.bodyHtml, preheader: e.preheader });

  test('every link goes to the live site, in both halves', () => {
    const all = [...links(html), ...links(e.text)];
    expect(all.length, 'found the links').toBeGreaterThanOrEqual(8);
    for (const url of all) expect(url.startsWith(LIVE), url).toBe(true);
  });

  test('every page link carries the campaign tags, and the text half offers the same pages as the HTML', () => {
    const page = (u: string) => u.startsWith(LIVE) && !/\.png$/.test(u);
    const htmlPages = links(html).filter(page);
    for (const url of htmlPages) {
      const q = new URL(url).searchParams;
      for (const [k, v] of Object.entries(REENGAGE_UTM)) expect(q.get(k), `${k} on ${url}`).toBe(v);
      expect(q.get('utm_content'), url).toBeTruthy();
    }
    const textPages = new Set(links(e.text));
    for (const url of htmlPages) expect(textPages.has(url), url).toBe(true);
  });

  test('it states the product, not a copy of it', () => {
    expect(e.subject).toContain(String(FREE_SCREENER_RUNS));
    expect(e.text).toContain(`"${ALL_BASKET.label}"`);
    // noreply@ is unmonitored: feedback goes to the contact page, never a reply.
    expect(e.text).not.toMatch(/\breply\b/i);
  });

  test('the greeting is the first name, capitalised, or "there"', () => {
    expect(e.text.startsWith('Hi Ronald,')).toBe(true);
    expect(firstName('  Christian Nicole Rivera ')).toBe('Christian');
    expect(firstName('Glo')).toBe('Glo');
    expect(firstName('')).toBeNull();
    expect(firstName(null)).toBeNull();
    expect(buildReengageEmail(null).text.startsWith('Hi there,')).toBe(true);
    // A name is escaped in the HTML half.
    expect(buildReengageEmail('<b>x</b>').bodyHtml).not.toContain('<b>x</b>');
  });
});

import { expect, test } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';

import {
  WELCOME_STALE_DAYS,
  queueWelcomeEmail,
  selectWelcomeDue,
  sendDueWelcomeEmails,
} from '@/lib/email/welcomeQueue';

/**
 * The welcome email never reaches an account being deleted (found 2026-12-22: a reader
 * deleted their account four minutes after joining and was still due one the next day).
 * Pure: a small in-memory `profiles` table applies the filters the code really asks for.
 * `deletion-notice.spec.ts` covers the other half, on the real button and database.
 */

type Row = Record<string, unknown> & { id: string };

function fakeDb(rows: Row[], beforeWrite?: () => void) {
  const from = () => {
    const tests: ((r: Row) => boolean)[] = [];
    let patch: Record<string, unknown> | null = null;
    const run = () => {
      if (patch) beforeWrite?.();
      const hit = rows.filter((r) => tests.every((t) => t(r)));
      const out = hit.map((r) => ({ ...r }));
      if (patch) hit.forEach((r) => Object.assign(r, patch));
      return out;
    };
    const add = (t: (r: Row) => boolean) => (tests.push(t), b);
    const b = {
      select: () => b,
      update: (p: Record<string, unknown>) => ((patch = p), b),
      eq: (c: string, v: unknown) => add((r) => r[c] === v),
      is: (c: string, v: unknown) => add((r) => (r[c] ?? null) === v),
      not: (c: string, _op: string, v: unknown) => add((r) => (r[c] ?? null) !== v),
      lte: (c: string, v: string) => add((r) => r[c] != null && String(r[c]) <= v),
      gte: (c: string, v: string) => add((r) => r[c] != null && String(r[c]) >= v),
      order: () => b,
      range: () => b,
      maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
      then: (ok: (v: unknown) => unknown) => ok({ data: run(), error: null }),
    };
    return b;
  };
  return { from } as unknown as SupabaseClient;
}

const NOW = '2026-12-24T03:00:00.000Z';
const DUE = '2026-12-24T01:00:00.000Z';
const row = (id: string, o: Record<string, unknown> = {}): Row => ({
  id,
  email: `${id}@gmail.com`,
  display_name: null,
  welcome_email_due_at: DUE,
  deletion_scheduled_at: null,
  ...o,
});
const sender = (ok = true) => {
  const to: string[] = [];
  return { to, send: async (o: { to: string }) => (to.push(o.to), ok) };
};

test('only an account that is due, recent and not being deleted is picked', async () => {
  const stale = new Date(Date.parse(NOW) - (WELCOME_STALE_DAYS * 24 + 1) * 3_600_000).toISOString();
  const db = fakeDb([
    row('due'),
    row('deleted', { deletion_scheduled_at: '2027-01-21T00:00:00.000Z' }),
    row('tomorrow', { welcome_email_due_at: '2026-12-24T09:00:00.000Z' }),
    row('stale', { welcome_email_due_at: stale }),
    row('already', { welcome_email_due_at: null }),
  ]);
  const { data } = await selectWelcomeDue(db, NOW);
  expect(data?.map((r) => r.id)).toEqual(['due']);
});

test('it is sent once, however often the job runs', async () => {
  const db = fakeDb([row('a'), row('b')]);
  const { to, send } = sender();
  expect(await sendDueWelcomeEmails(db, NOW, send)).toEqual({ sent: 2, failed: 0 });
  expect(await sendDueWelcomeEmails(db, NOW, send)).toEqual({ sent: 0, failed: 0 });
  expect(to).toEqual(['a@gmail.com', 'b@gmail.com']);
});

test('an account deleted while the job is running gets nothing', async () => {
  const rows = [row('a')];
  const db = fakeDb(rows, () => {
    rows[0]!.deletion_scheduled_at = '2027-01-23T00:00:00.000Z';
  });
  const { to, send } = sender();
  expect(await sendDueWelcomeEmails(db, NOW, send)).toEqual({ sent: 0, failed: 0 });
  expect(to).toEqual([]);
});

test('a failed send is still owed, and goes out on the next run', async () => {
  const rows = [row('a')];
  const db = fakeDb(rows);
  expect(await sendDueWelcomeEmails(db, NOW, sender(false).send)).toEqual({ sent: 0, failed: 1 });
  expect(rows[0]!.welcome_email_due_at).toBe(DUE);
  expect(await sendDueWelcomeEmails(db, NOW, sender().send)).toEqual({ sent: 1, failed: 0 });
});

test('it is queued in production only, half a day ahead, and never for a test address', async () => {
  const before = process.env['VERCEL_ENV'];
  const now = new Date('2026-12-23T13:00:00.000Z');
  const rows = [row('a', { welcome_email_due_at: null })];
  try {
    delete process.env['VERCEL_ENV'];
    expect(await queueWelcomeEmail(fakeDb(rows), { userId: 'a', to: 'a@gmail.com', now })).toBe(false);
    process.env['VERCEL_ENV'] = 'production';
    expect(await queueWelcomeEmail(fakeDb(rows), { userId: 'a', to: 'a@example.com', now })).toBe(false);
    expect(rows[0]!.welcome_email_due_at).toBeNull();
    expect(await queueWelcomeEmail(fakeDb(rows), { userId: 'a', to: 'a@gmail.com', now })).toBe(true);
    expect(rows[0]!.welcome_email_due_at).toBe('2026-12-24T01:00:00.000Z');
  } finally {
    if (before === undefined) delete process.env['VERCEL_ENV'];
    else process.env['VERCEL_ENV'] = before;
  }
});

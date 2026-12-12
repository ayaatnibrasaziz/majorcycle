'use client';

import { useEffect, useState } from 'react';
import { Lock, AlertCircle } from 'lucide-react';

import { track } from '@/lib/analytics';

import { Button } from '@/components/ui/button';
import { UpgradeDialog } from '@/components/UpgradeDialog';
import { SupportDialog } from '@/components/SupportDialog';
import type { AccessDenialReason } from '@/lib/entitlement';
import { DENIAL_COPY, DISPUTE_ENDED_COPY } from '@/lib/denialCopy';
import { disputeEnded } from '@/lib/planStatus';

/**
 * The locked state of a WHOLE premium page (F3 Step 10, owner-requested).
 *
 * /run, /results and the report used to `redirect()` an unentitled viewer to the
 * public /pricing page. That threw a signed-in reader out of the app entirely — the
 * sidebar, the header and the account menu all vanished, and the page they landed on
 * looks signed-out. A held account then got a second jump, onward to /contact, and had
 * to retype the name and email we already hold.
 *
 * This panel is the same idea as PremiumLockCard on Stock Detail, sized for a page:
 * the app shell stays, the route stays, the sidebar still shows where they are, and
 * the explanation arrives in the SAME UpgradeDialog every other lock opens (blurred
 * backdrop, Escape returns them here). Nothing about being unentitled should feel like
 * being logged out.
 *
 * SECURITY NOTE. This is presentation only. The page that renders it must return it
 * BEFORE fetching any premium payload — a panel drawn over data already loaded into
 * props would ship the scores in the RSC payload regardless of what's on screen
 * (CLAUDE.md 11b). The real boundary is the proxy's 402 and the Python functions.
 */

// The reasons themselves live in lib/denialCopy.ts, shared with the Stock Detail lock window.

export function PremiumLockPage({
  /** Key into UpgradeDialog's FEATURES map — it supplies the long explanation. */
  feature,
  /** One line naming what this page does, for someone who has never seen it. */
  blurb,
  reason,
  subscriptionStatus = null,
  /** Prefill the support form so a held reader doesn't retype what we hold. */
  displayName = '',
  email = '',
  freeUsed,
}: {
  /** Free screens this account has used (the /run lock only) — for analytics. */
  freeUsed?: number;
  feature: string;
  blurb: string;
  reason: AccessDenialReason;
  /** Tells a dispute that is still open from one that has ended the plan. */
  subscriptionStatus?: string | null;
  displayName?: string;
  email?: string;
}) {
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);

  // A whole page behind the paywall (the screener for a free reader). `reason` says
  // which kind of lock: never had a plan, trial over, payment failed, on hold.
  useEffect(() => {
    track('view_paywall', {
      feature,
      location: 'page',
      reason,
      ...(freeUsed != null ? { free_used: freeUsed } : {}),
    });
  }, [feature, reason, freeUsed]);

  // A hold isn't a sales situation: /api/checkout and /api/portal both refuse this
  // account, so an upgrade prompt would be an offer we decline at the till. Support is
  // the only action that changes anything, and it opens in place.
  const blocked = reason === 'billing_blocked';
  const ended = disputeEnded(blocked, subscriptionStatus);
  const cardFailed = reason === 'payment_failed';
  // A failed card and a dispute are already explained by the banner at the top of every
  // signed-in page (components/PaymentBanner.tsx), so the panel does not say it a second
  // time; it offers the fix instead (owner, 2026-10-03).
  const notice = cardFailed || blocked ? null : DENIAL_COPY[reason];
  // "Browsing … stays free" is said ONCE per screen (owner, 2026-10-12). The banner says
  // it for a failed card or a hold, and some reasons' own notice says it; the closing
  // line then repeated it a few lines lower. Read from the copy, so a new reason that
  // mentions it is covered without a second list.
  // ⚠️ Not after a LOST dispute: that banner (DISPUTE_ENDED_COPY) never mentions it, so
  // dropping the line there left the reader not told at all — the test's control caught it.
  const saysFreeAlready = cardFailed || (blocked && !ended) || /Browsing/.test(notice?.body ?? '');

  return (
    <div className="max-w-2xl">
      <div className="card" role="note">
        <div className="card-header">
          <div className="card-title flex items-center gap-[6px]">
            <Lock
              className="h-[13px] w-[13px] text-[var(--text-muted)]"
              strokeWidth={2}
              aria-hidden="true"
            />
            {/* Always the feature, never the situation: the banner below announces a
                hold, and having both say "Your account is on hold" read as a stutter. */}
            {feature}
          </div>
        </div>

        <div className="card-body">
          {notice && (
            <div
              role="status"
              className="mb-4 flex gap-2.5 rounded-[var(--radius-sm)] border border-[var(--status-warning-border)] bg-[var(--status-warning-surface)] px-3.5 py-3"
            >
              <AlertCircle
                className="mt-[1px] h-[15px] w-[15px] flex-shrink-0 text-[var(--status-warning)]"
                strokeWidth={2}
                aria-hidden="true"
              />
              <div>
                <p className="text-[12.5px] font-semibold text-[var(--status-warning-ink)]">{notice.title}</p>
                <p className="mt-1 text-[12px] leading-relaxed text-[var(--status-warning-ink)]">
                  {notice.body}
                </p>
              </div>
            </div>
          )}

          <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
            {ended
              ? `${feature} is part of the paid analysis.`
              : blocked
                ? // "Contact us and we'll sort it out" is the banner's sentence, directly above.
                  `${feature} is part of the paid analysis, and it comes back as soon as the dispute is settled.`
                : blurb}
          </p>

          <div className="mt-5">
            {blocked ? (
              <Button variant="primary" onClick={() => setSupportOpen(true)}>
                Contact support
              </Button>
            ) : cardFailed ? (
              // Stripe's billing page, where the card is changed — the same plain form
              // POST as the banner and the Account page, so it works before hydration.
              <div className="flex flex-wrap items-center gap-3">
                <form action="/api/portal" method="post">
                  <Button type="submit" variant="primary">
                    Update card
                  </Button>
                </form>
                <Button variant="ghost" onClick={() => setUpgradeOpen(true)}>
                  See what&apos;s included
                </Button>
              </div>
            ) : (
              <Button variant="primary" onClick={() => setUpgradeOpen(true)}>
                See what&apos;s included
              </Button>
            )}
          </div>

          {/* The disclaimer is the shell's strip above every signed-in page (AppShell),
              so it is not repeated here (simplify plan: one short line, in one place). */}
          {!saysFreeAlready && (
            <p className="mt-5 border-t border-[var(--border)] pt-4 text-[11.5px] leading-relaxed text-[var(--text-muted)]">
              Browsing, price charts and company financials stay free.
            </p>
          )}
        </div>
      </div>

      <UpgradeDialog open={upgradeOpen} onOpenChange={setUpgradeOpen} feature={feature} />

      <SupportDialog
        open={supportOpen}
        onOpenChange={setSupportOpen}
        defaultName={displayName}
        defaultEmail={email}
        description={ended ? DISPUTE_ENDED_COPY.support : 'Your account is on hold because a payment was disputed. Tell us what happened and we’ll sort it out with you by email.'}
      />
    </div>
  );
}

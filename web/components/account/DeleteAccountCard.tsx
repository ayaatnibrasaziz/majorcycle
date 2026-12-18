'use client';

import { useState, useSyncExternalStore } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { Dialog, DialogSheetContent, DialogSheetHeader } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { requestAccountDeletion } from '@/app/(app)/account/actions';
import { ACCOUNT_DELETION_GRACE_DAYS } from '@/lib/account';
import { clearStoredRuns } from '@/lib/analysis';
import { track } from '@/lib/analytics';
import {
  deletionSubscriptionLine,
  type DeletionSubscriptionKind,
} from '@/lib/deletionSubscription';

// The viewer's device IANA timezone (client-only; '' on the server / no JS). Sent
// with the deletion request so the "deletion scheduled" email shows the date in the
// zone the user is actually in — never a country guess. See coding-standards.md §16.
const noopSubscribe = () => () => {};
function getDeviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return '';
  }
}

/**
 * Delete account: a small red link under the Account list that opens a pop-up with a
 * tick-to-confirm (simplify plan, Stage 4, owner-approved). It used to be a whole card
 * at the foot of the page; the rule is unchanged — the button that acts stays disabled
 * until the box is ticked. Submitting calls the `requestAccountDeletion` server action
 * (schedules the 30-day soft-delete, emails the user, signs them out, and redirects to
 * /deletion-requested) through a native form POST.
 *
 * `subscription` (computed on the server by lib/deletionSubscription.ts — the same rule
 * the email and /reactivate read) picks the one sentence about what deletion does to
 * the subscription. It carries no dates: this pop-up cannot know the reader's time zone
 * on the server, and the email that follows states them.
 */
export function DeleteAccountCard({
  subscription = 'none',
}: {
  subscription?: DeletionSubscriptionKind;
}) {
  const [open, setOpen] = useState(false);
  const [ack, setAck] = useState(false);
  const timeZone = useSyncExternalStore(noopSubscribe, getDeviceTimeZone, () => '');

  const subLine = deletionSubscriptionLine(subscription, { deletionDate: null, periodEnd: null });

  return (
    <div className="flex justify-center">
      <button type="button" className="acct-delete" onClick={() => setOpen(true)}>
        <Trash2 className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
        Delete account
      </button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          // Closing un-ticks the box, so the next opening starts from "not yet".
          if (!next) setAck(false);
        }}
      >
        <DialogSheetContent data-delete-dialog aria-describedby={undefined}>
          <DialogSheetHeader
            icon={
              <Trash2
                className="h-[18px] w-[18px] flex-shrink-0 text-[var(--status-danger-ink)]"
                strokeWidth={2}
                aria-hidden="true"
              />
            }
            title="Delete account"
          />
          <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-[18px] py-4">
            {/* ⚠️ The wash and the border were `--tint-tier-5` / `--tint-tier-5-strong`
                — the BEARISH RATING tints — under text that had already moved to
                `--status-danger-ink`. Half a migration: 5A-102 moved every ink and left
                the surface behind on our judgement of a stock. The guard could not see
                it either: it matches `role="alert"`, and this panel carries no role. */}
            <div className="flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-[var(--status-danger-tint-strong)] bg-[var(--status-danger-tint)] px-3 py-2.5 text-[13px] leading-relaxed text-[var(--status-danger-ink)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" strokeWidth={2} aria-hidden />
              <p>
                This schedules your account for <strong>permanent deletion</strong>{' '}
                {`in ${ACCOUNT_DELETION_GRACE_DAYS} days`}. You&apos;ll be signed out and
                emailed a confirmation. Sign back in before then to cancel.
              </p>
            </div>

            {subLine && (
              <p className="text-[12.5px] leading-relaxed text-[var(--text-secondary)]">{subLine}</p>
            )}

            <label className="flex items-start gap-2.5 text-[13px] leading-relaxed text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={ack}
                onChange={(e) => setAck(e.target.checked)}
                className="mt-0.5 h-[18px] w-[18px] flex-shrink-0 accent-[var(--status-danger)]"
              />
              I understand my account will be permanently deleted after{' '}
              {ACCOUNT_DELETION_GRACE_DAYS} days.
            </label>
          </div>

          <div className="flex-shrink-0 border-t border-[var(--border)] px-[18px] py-3">
            {/* Submits the server action; disabled until acknowledged. The hidden field
                carries the device timezone for the email date. */}
            <form action={requestAccountDeletion}>
              <input type="hidden" name="timeZone" value={timeZone} />
              {/* Screener results kept in this browser leave with the account. */}
              <Button
                type="submit"
                variant="destructive"
                className="w-full"
                disabled={!ack}
                onClick={() => {
                  track('account_deletion_requested');
                  clearStoredRuns();
                }}
              >
                Schedule deletion
              </Button>
            </form>
          </div>
        </DialogSheetContent>
      </Dialog>
    </div>
  );
}

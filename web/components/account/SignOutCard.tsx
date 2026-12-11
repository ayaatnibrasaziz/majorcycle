'use client';

import { LogOut } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { clearStoredRuns } from '@/lib/analysis';

/**
 * Sign out, on the Account page (simplify plan, Stage 1: "Sign out moves onto the
 * Account page"). It used to sit in the header's email menu, which is gone now that
 * Account is a tab.
 *
 * ⚠️ Still a native form POST to /auth/signout, so it works before hydration and with
 * JavaScript off. Screener results kept in this browser go with the session
 * (lib/analysis.tsx): cleared on the button's CLICK rather than `onSubmit`, because a
 * form with its own submit handler must wait for hydration (auth-early-input.spec.ts).
 */
export function SignOutCard({ email }: { email: string }) {
  return (
    <section className="card">
      <div className="card-body flex flex-wrap items-center justify-between gap-3">
        {/* The email the header menu used to show, so a shared computer still says
            WHOSE account is open, next to the way out of it. */}
        <p className="min-w-0 text-[13px] text-[var(--text-secondary)] break-words">
          {email ? (
            <>Signed in as <span className="font-semibold text-[var(--text-primary)]">{email}</span></>
          ) : (
            'Signed in on this device.'
          )}
        </p>
        <form action="/auth/signout" method="post">
          <Button type="submit" variant="secondary" size="sm" onClick={clearStoredRuns}>
            <LogOut className="h-[14px] w-[14px]" strokeWidth={1.8} aria-hidden="true" />
            Sign out
          </Button>
        </form>
      </div>
    </section>
  );
}

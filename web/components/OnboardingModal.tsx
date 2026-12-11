'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { AlertTriangle } from 'lucide-react';
import { Dialog, DialogSheetContent, DialogSheetHeader } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { track } from '@/lib/analytics';
import { Label } from '@/components/ui/label';
import { acknowledgeDisclaimer } from '@/app/(app)/actions';
import { RATING_PARTS } from '@/lib/ratingDefinition';
import { OVERALL_LABELS, tierFromLabel } from '@/lib/ratings';

export function OnboardingModal() {
  const router = useRouter();
  const [acknowledged, setAcknowledged] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // NOTE (F3 Step 10): opening this dialog logs a React hydration warning in dev —
  // Radix sets `aria-hidden` directly on sibling DOM nodes, and App Router hydrates
  // the page subtree progressively, so the mutation lands on nodes React hasn't
  // hydrated yet. Deferring the open makes it MORE likely, not less; `ssr: false`,
  // `useSyncExternalStore` and a `requestAnimationFrame` were all tried and none
  // helps, because the race is with a subtree that hydrates later regardless.
  // The warning is cosmetic (React keeps the client's aria-hidden, which is the
  // correct accessible state) and dev-only. Fixing it properly means either dropping
  // Radix's modal semantics — losing the focus trap on a mandatory disclaimer — or
  // making onboarding its own route instead of an overlay. Left as-is deliberately.


  async function handleProceed() {
    if (!acknowledged) return;
    setLoading(true);
    setError(null);
    // Server action — writes with the authenticated cookie-bound session, so it
    // can't silently no-op the way a cold browser-client write could.
    const { ok } = await acknowledgeDisclaimer();
    if (ok) {
      track('onboarding_complete');
      router.refresh();
    } else {
      setError('Something went wrong. Please try again.');
      setLoading(false);
    }
  }

  return (
    <Dialog open>
      {/* The shared pop-up shell (simplify plan, Stage 5, owner-approved 2026-12-11):
          a sheet from the bottom on a phone, centred from 768px. No ✕ — the window is
          the acknowledgement, and Escape cannot close it either (no onOpenChange). */}
      <DialogSheetContent
        hideClose
        data-onboarding
        className="min-[768px]:w-[min(520px,calc(100vw-2rem))] min-[768px]:max-h-[92vh]"
      >
        <DialogSheetHeader
          className="pr-[18px]"
          icon={
            <Image
              src="/logo.png"
              alt=""
              width={36}
              height={36}
              className="h-9 w-9 flex-shrink-0 rounded-[8px] shadow-[0_2px_8px_rgba(30,92,179,.3)]"
            />
          }
          title="Welcome to MajorCycle"
          description="Two things to know before you start."
        />

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-[18px] py-4 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
          <section aria-labelledby="onb-rating">
            <h2
              id="onb-rating"
              className="mb-2.5 text-[10px] font-bold uppercase tracking-[0.6px] text-[var(--text-muted)]"
            >
              How the rating works
            </h2>
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
              {/* The three parts of the rating, from the ONE definition every surface
                  reads (lib/ratingDefinition.ts), weights included. Strings, not JSX
                  text, so no entity can eat a space here (CLAUDE.md 11ac). */}
              {RATING_PARTS.map((part) => (
                <li key={part.key} className="flex items-start gap-2.5">
                  <span className="mt-px min-w-[40px] flex-shrink-0 rounded-[4px] bg-[var(--brand-light)] py-[3px] text-center font-[family-name:var(--font-mono)] text-[11px] font-bold text-[var(--brand-mid)]">
                    {`${part.weight}%`}
                  </span>
                  <span>
                    <strong className="text-[var(--text-primary)]">{part.name}</strong>
                    {` — ${part.what}`}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mb-2 mt-3">
              {'Together they make the '}
              <strong className="text-[var(--text-primary)]">Overall Rating</strong>
              {', 0–100, shown as one of five labels:'}
            </p>
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0" aria-label="The five labels">
              {OVERALL_LABELS.map((label) => (
                <li key={label} className={`tier-badge tier-badge--${tierFromLabel(label)}`}>
                  {label}
                </li>
              ))}
            </ul>
          </section>

          <section
            aria-labelledby="onb-disclaimer"
            className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-stripe)] px-3.5 py-3"
          >
            <h2
              id="onb-disclaimer"
              className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[var(--text-primary)]"
            >
              <AlertTriangle className="h-[15px] w-[15px] flex-shrink-0 text-[var(--status-warning-ink)]" aria-hidden="true" />
              Information only — not financial advice
            </h2>
            {/* The same three statements the window has always made (decision #23/#24):
                not advice, the labels are not recommendations, the past does not predict. */}
            <ul className="m-0 flex list-disc flex-col gap-1.5 pl-4 text-[12px]">
              <li>
                {'MajorCycle is an educational and informational tool only. Nothing here is financial or investment advice, or a recommendation to buy or sell any security.'}
              </li>
              <li>
                {'The five labels are '}
                <strong className="text-[var(--text-primary)]">algorithmic summaries, not recommendations</strong>
                {'. Analyst views are shown word for word, as third-party data.'}
              </li>
              <li>
                {'Past performance does not indicate future results. Do your own research, and speak to a qualified financial adviser before you invest.'}
              </li>
            </ul>
          </section>
        </div>

        <div className="flex flex-shrink-0 flex-col gap-3 border-t border-[var(--border)] px-[18px] py-3.5">
          {error && (
            <p
              role="alert"
              className="rounded-[var(--radius-sm)] border border-[var(--status-danger-tint-strong)] bg-[var(--status-danger-tint)] px-3 py-2 text-[12px] text-[var(--status-danger-ink)]"
            >
              {error}
            </p>
          )}
          <div className="flex items-start gap-2.5">
            <Checkbox
              id="ack"
              className="mt-[2px] flex-shrink-0"
              checked={acknowledged}
              onCheckedChange={(v) => setAcknowledged(v === true)}
            />
            <Label
              htmlFor="ack"
              className="cursor-pointer text-[13px] font-medium normal-case tracking-normal leading-snug text-[var(--text-primary)]"
            >
              I understand and acknowledge — this is not financial advice
            </Label>
          </div>
          <Button onClick={handleProceed} disabled={!acknowledged || loading} size="lg" className="w-full">
            {loading ? 'Continuing…' : 'Continue to MajorCycle →'}
          </Button>
          {/* The documents this screen asks the reader to accept, and a way out for
              someone who would rather not (beta review D-10: it had neither). The
              links open beside this screen so nobody loses their place in it. */}
          <div className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1 text-[11.5px] text-[var(--text-muted)]">
            <a href="/terms" target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-[var(--brand-mid)]">
              Terms of Service
            </a>
            <a href="/privacy" target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-[var(--brand-mid)]">
              Privacy Policy
            </a>
            <form action="/auth/signout" method="post">
              <button type="submit" className="underline underline-offset-2 hover:text-[var(--brand-mid)]">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </DialogSheetContent>
    </Dialog>
  );
}

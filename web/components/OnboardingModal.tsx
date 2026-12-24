'use client';

import { useActionState, useRef, useState, type FormEvent, type InvalidEvent } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Check } from 'lucide-react';
import { SHEET_BOX_CLASS, SHEET_HEADER_CLASS } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { track } from '@/lib/analytics';
import { Label } from '@/components/ui/label';
import { acknowledgeDisclaimer, acknowledgeDisclaimerForm } from '@/app/(app)/actions';
import { RATING_PARTS } from '@/lib/ratingDefinition';
import { OVERALL_LABELS, tierFromLabel } from '@/lib/ratings';
import { useHydrated } from '@/lib/useHydrated';
import { cn } from '@/lib/utils';

/**
 * The first thing a new account sees, and the whole page while it shows.
 *
 * ⚠️ PART OF THE PAGE, NOT A RADIX POP-UP. Radix draws a pop-up only once React has
 * started, so the page the server sent held no words at all: measured live on
 * 2026-12-23, a new sign-up looked at a BLANK screen for 2.2 s on a good connection,
 * 3.6 s on slow 4G and 7–8 s on a weak one, and 5 of the last 24 accounts stopped there.
 * Nothing is behind this window (the (app) layout returns it alone), so it needs no
 * focus trap and nothing hidden from a screen reader.
 *
 * It also WORKS before the scripts arrive: the tick is a real checkbox and Continue
 * submits a real form to a server action. `e2e/welcome-window.spec.ts` holds both.
 *
 * ⚠️ PRESSING CONTINUE WITHOUT THE TICK GETS OUR OWN ANSWER, beside the box (owner,
 * 2026-12-24). The browser's bubble was the only one: it covers half the button and the
 * words of the tick, and one new account pressed Continue six times and left. Before the
 * scripts arrive the browser's bubble still answers.
 */
export function OnboardingModal() {
  const router = useRouter();
  const hydrated = useHydrated();
  const [acknowledged, setAcknowledged] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  /** How many times Continue was pressed without the tick. 0 = nothing to say. */
  const [missed, setMissed] = useState(0);
  const tickRow = useRef<HTMLDivElement>(null);
  const [sent, submitForm] = useActionState(acknowledgeDisclaimerForm, null);
  const error = failed || sent?.ok === false;

  async function handleProceed(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setFailed(false);
    // Server action — writes with the authenticated cookie-bound session, so it
    // can't silently no-op the way a cold browser-client write could.
    const { ok } = await acknowledgeDisclaimer().catch(() => ({ ok: false }));
    if (ok) {
      track('onboarding_complete');
      router.refresh();
    } else {
      setFailed(true);
      setLoading(false);
    }
  }

  /** The browser refused the press because the box is empty: say so ourselves. */
  function handleMissingTick(event: InvalidEvent<HTMLInputElement>) {
    event.preventDefault();
    const box = event.currentTarget;
    if (missed === 0) track('form_error', { form: 'welcome', reason: 'tick_missing' });
    setMissed((n) => n + 1);
    // `nearest` moves nothing when the row is already in sight, and brings it in when it is
    // not (a phone held sideways, very large text). Focus must not scroll on its own.
    window.requestAnimationFrame(() => {
      tickRow.current?.scrollIntoView({ block: 'nearest' });
      box.focus({ preventScroll: true });
    });
  }

  return (
    <main id="main-content">
      <div className="fixed inset-0 bg-black/50" aria-hidden="true" />
      {/* The shared pop-up shell (simplify plan, Stage 5, owner-approved 2026-12-11):
          a sheet from the bottom on a phone, centred from 768px. No ✕ — the window is
          the acknowledgement. */}
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="onb-title"
        aria-describedby="onb-sub"
        action={submitForm}
        onSubmit={handleProceed}
        data-dialog-sheet
        data-onboarding
        className={cn(SHEET_BOX_CLASS, 'group min-[768px]:w-[min(520px,calc(100vw-2rem))] min-[768px]:max-h-[92vh]')}
      >
        <div className={cn(SHEET_HEADER_CLASS, 'pr-[18px]')}>
          <h1
            id="onb-title"
            className="flex items-center gap-2 text-[16px] font-bold tracking-tight text-[var(--text-primary)]"
          >
            <Image
              src="/logo.png"
              alt=""
              width={36}
              height={36}
              priority
              className="h-9 w-9 flex-shrink-0 rounded-[8px] shadow-[0_2px_8px_rgba(30,92,179,.3)]"
            />
            Welcome to MajorCycle
          </h1>
          <p id="onb-sub" className="text-[12px] leading-relaxed text-[var(--text-secondary)]">
            Two things to know before you start.
          </p>
        </div>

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
              Something went wrong. Please try again.
            </p>
          )}
          <div ref={tickRow} className="ack-row" data-missed={missed > 0 ? '' : undefined}>
            {/* ABOVE the box, so neither the box nor the button moves on a phone, where the
                sheet stands on the bottom edge. From 768px the pop-up is centred, and a phone held
                sideways scrolls as a whole, so there the line's room is always kept. */}
            <p id="ack-missing" role="alert" className="ack-missing">
              {missed > 0 && 'Tick this box to continue'}
            </p>
            {/* A fresh ring for every press, so a second press is answered too. */}
            {missed > 0 && <span key={missed} className="ack-pulse" aria-hidden="true" />}
            <div className="flex items-start gap-2.5">
            {/* The look of components/ui/checkbox.tsx, on a real checkbox: that one is a
                button that does nothing until the scripts arrive. */}
            <span className="relative mt-[2px] h-4 w-4 flex-shrink-0">
              <input
                id="ack"
                name="ack"
                value="yes"
                type="checkbox"
                required
                // A tick made before the scripts arrived is kept.
                ref={(el) => {
                  if (el?.checked && !acknowledged) setAcknowledged(true);
                }}
                aria-invalid={missed > 0 || undefined}
                aria-describedby={missed > 0 ? 'ack-missing' : undefined}
                onInvalid={handleMissingTick}
                onChange={(e) => {
                  setAcknowledged(e.target.checked);
                  if (e.target.checked) setMissed(0);
                }}
                className="peer absolute inset-0 m-0 h-4 w-4 cursor-pointer appearance-none rounded-[3px] border border-[var(--border-strong)] bg-[var(--bg-surface)] transition-colors checked:border-[var(--brand-mid)] checked:bg-[var(--brand-mid)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-bright)]"
              />
              <Check
                className="pointer-events-none absolute inset-0 m-auto h-2.5 w-2.5 text-white opacity-0 peer-checked:opacity-100"
                strokeWidth={3}
                aria-hidden="true"
              />
            </span>
            <Label
              htmlFor="ack"
              className="cursor-pointer text-[13px] font-medium normal-case tracking-normal leading-snug text-[var(--text-primary)]"
            >
              I understand and acknowledge — this is not financial advice
            </Label>
            </div>
          </div>
          {/* Faded until the box is ticked, by CSS, so it is right before the scripts too.
              Never truly disabled: a press without the tick makes the browser say why. */}
          <Button
            type="submit"
            // Before the scripts the server cannot know about the tick, so it claims nothing.
            aria-disabled={hydrated ? !acknowledged || loading : undefined}
            size="lg"
            className={cn('w-full group-has-[#ack:not(:checked)]:opacity-65', loading && 'opacity-65')}
          >
            {loading ? 'Continuing…' : 'Continue to MajorCycle →'}
          </Button>
          {/* The documents this screen asks the reader to accept (beta review D-10). They
              open beside this screen so nobody loses their place in it. No Sign out here
              (owner, 14 Dec 2026): closing the page is enough, and the window asks again
              next time. */}
          <div className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1 text-[11.5px] text-[var(--text-muted)]">
            <a href="/terms" target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-[var(--brand-mid)]">
              Terms of Service
            </a>
            <a href="/privacy" target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-[var(--brand-mid)]">
              Privacy Policy
            </a>
          </div>
        </div>
      </form>
    </main>
  );
}

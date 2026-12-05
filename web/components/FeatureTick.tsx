import { Check } from 'lucide-react';

/**
 * The tick beside every "what you get" line: the sign-up page, the pricing page, the
 * locked-feature window and the trial window (owner, 2026-12-04: green circled ticks,
 * "more professional" than the plain blue ones two of them used). ONE component, so the
 * four lists cannot drift apart again (CLAUDE.md 11c).
 *
 * `--status-success`, never a rating colour: a tick confirms something is included, it
 * is not a verdict on a stock (e2e/status-danger.spec.ts).
 */
export function FeatureTick() {
  return (
    <span
      aria-hidden="true"
      className="mt-[2px] flex h-[15px] w-[15px] flex-shrink-0 items-center justify-center rounded-full bg-[var(--status-success)]"
    >
      <Check className="h-[10px] w-[10px] text-white" strokeWidth={3.5} />
    </span>
  );
}

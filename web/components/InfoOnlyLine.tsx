/**
 * "Information only · Educational analysis, not financial advice."
 *
 * The ONE short disclaimer line (simplify plan, Stage 7 — owner-approved 10 Dec),
 * used above the fold on the home page and under the heading on the Learn and
 * Articles indexes. The full sentence is still there for every reader: in the
 * footer of every public page, in the box inside every article and Learn piece
 * (`LegalNotice`), and in section 01 of the Disclaimer page.
 *
 * One component rather than three copies of the words, because a disclaimer is the
 * text that must never drift (CLAUDE.md 11c, #4/#12). `className` carries only the
 * caller's spacing and type size.
 */
export function InfoOnlyLine({ className = '' }: { className?: string }) {
  return (
    <p data-info-only className={`flex items-start gap-[10px] text-[var(--text-secondary)] ${className}`}>
      {/* --text-secondary, not --text-muted: this is the legally material line, and
          muted measures 2.69:1 on --bg-page. */}
      <span className="mt-px flex-none rounded-full border border-[var(--brand-light-border)] bg-[var(--brand-light)] px-[9px] py-[3px] text-[9px] font-bold uppercase leading-[1.4] tracking-[0.1em] text-[var(--brand-mid)]">
        Information only
      </span>
      <span>Educational analysis, not financial advice.</span>
    </p>
  );
}

'use client';

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

/**
 * The Stock page's folds (simplify plan, Stage 5, owner-approved 2026-12-11): a long
 * company overview shows three lines and "Read more"; a long list on a phone shows
 * five and "Show all 10".
 *
 * ⚠️ **The fold is CSS, scoped to the live page's tab panels** (`.stock-tab-panel` in
 * globals.css). The downloaded report renders these same components with no tab
 * panels, so it always shows everything open — a file you keep should not hide half
 * of itself behind buttons that need a click to read. Without JavaScript the
 * `<noscript>` rule in StockTabs opens every fold too.
 *
 * ⚠️ **Nothing is removed from the page**: the hidden rows are still in the HTML, so a
 * search engine, a screen reader's "find" and Ctrl+F all still reach them once open,
 * and the counts a reader sees ("Show all 10") are the rows actually present.
 */

/** Three lines of text, then "Read more" — shown only if the text is longer than that. */
export function ReadMore({ children, className }: { children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Measure whether the clamp actually cut anything. In the report there is no clamp
  // (see above), so this is false there and no button is drawn.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = () => {
      if (el.closest('[data-fold-open="true"]')) return;
      setLong(el.scrollHeight > el.clientHeight + 1);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div data-fold="text" data-fold-open={open}>
      <div ref={ref} className={className ? `fold-text ${className}` : 'fold-text'}>
        {children}
      </div>
      {(long || open) && (
        <button type="button" className="fold-more" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? 'Show less' : 'Read more'}
          <ChevronDown className="fold-more-chev" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/**
 * A list that shows its first five rows on a phone, then "Show all {count}". The list
 * element itself carries `data-fold-list`; its direct children are the rows.
 */
export function FoldList({
  count,
  moreLabel,
  children,
}: {
  /** How many rows the list holds — the button says it, and hides below six. */
  count: number;
  /** Instead of "Show all {count}" (the news list says "Show 5 more"). */
  moreLabel?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div data-fold="list" data-fold-open={open}>
      {children}
      {count > 5 && (
        <button type="button" className="fold-more fold-more--list" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? 'Show less' : (moreLabel ?? `Show all ${count}`)}
          <ChevronDown className="fold-more-chev" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

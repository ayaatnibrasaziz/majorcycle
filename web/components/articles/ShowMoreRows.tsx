'use client';

import { Children, cloneElement, isValidElement, useState } from 'react';

import { Button } from '@/components/ui/button';

/** How many rows show at first, and how many each press adds. */
export const ARTICLE_ROWS_STEP = 10;

/**
 * The Articles list, ten at a time (simplify plan, Stage 7 — owner-approved 10 Dec:
 * "show the common path; fold the rest"). All of it was one list, 10,226px tall on a
 * phone.
 *
 * ⚠️ Every row stays in the HTML and is only HIDDEN (the `hidden` attribute), so a
 * crawler, a reader mode and "find in page" still reach every article, and no link
 * leaves the page. Without JavaScript the button does nothing; the rows it would
 * reveal are still in the document.
 */
export function ShowMoreRows({ children }: { children: React.ReactNode }) {
  const rows = Children.toArray(children);
  const [shown, setShown] = useState(ARTICLE_ROWS_STEP);
  const visible = Math.min(shown, rows.length);

  return (
    <>
      {rows.map((row, i) =>
        isValidElement<{ hidden?: boolean }>(row) ? cloneElement(row, { hidden: i >= visible }) : row,
      )}
      {rows.length > ARTICLE_ROWS_STEP && (
        <div className="art-more" data-articles-more>
          <p className="small text-[var(--text-secondary)]" aria-live="polite">
            {visible < rows.length ? `Showing ${visible} of ${rows.length}` : `Showing all ${rows.length}`}
          </p>
          {visible < rows.length && (
            <Button type="button" variant="outline" onClick={() => setShown((n) => n + ARTICLE_ROWS_STEP)}>
              Show {Math.min(ARTICLE_ROWS_STEP, rows.length - visible)} more
            </Button>
          )}
        </div>
      )}
    </>
  );
}

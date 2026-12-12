'use client';

import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

/**
 * One Key Metrics group — its heading row and its metric rows — as a `<tbody>`
 * (simplify plan, Stage 5). The six headings replace the Category chip that every
 * row used to carry.
 *
 * On a phone, on the live page, each heading opens and closes its group, and only
 * Valuation starts open: twenty-five rows was the longest scroll on the page. From
 * 768px, and always in the downloaded report, every group is open and the heading is
 * a plain label — the fold is CSS scoped to `.stock-tab-panel` (see Fold.tsx).
 */
export function KeyMetricsGroup({
  label,
  catClass,
  count,
  columns,
  startOpen,
  children,
}: {
  label: string;
  /** `mt-cat-*`: the category's colour, carried by the heading (globals.css). */
  catClass: string;
  count: number;
  /** How many columns the heading spans. */
  columns: number;
  /** Open on arrival on a phone. */
  startOpen: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(startOpen);
  const id = `km-group-${label.toLowerCase().replace(/[^a-z]+/g, '-')}`;
  return (
    <tbody className={`km-group ${catClass}`} data-km-open={open}>
      <tr className="km-group-row">
        <th colSpan={columns} scope="colgroup" id={id}>
          <span className="km-group-label">
            <span>{label}</span>
            <span className="km-group-count">{count}</span>
          </span>
          <button
            type="button"
            className="km-group-btn"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            <span>{label}</span>
            <span className="km-group-count">
              {count}
              <ChevronDown className="km-group-chev" aria-hidden="true" />
            </span>
          </button>
        </th>
      </tr>
      {children}
    </tbody>
  );
}

'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

import { Button } from '@/components/ui/button';

/**
 * The phone's "Show all seven" under the landing's worked-run cards. It only adds
 * `m7-cards--all` to the list beside it (the cards themselves are server HTML —
 * see `Mag7Cards`), then removes itself and moves focus to the first card it revealed.
 */
export function ShowAllSeven({ label }: { label: string }) {
  const [done, setDone] = useState(false);
  if (done) return null;
  return (
    <Button
      type="button"
      variant="outline"
      className="m7-show-all w-full"
      onClick={(e) => {
        const list = e.currentTarget.closest('[data-mag7-cards]')?.querySelector('.m7-cards');
        list?.classList.add('m7-cards--all');
        // The button is about to go, so focus moves to the first card it revealed
        // rather than falling to the top of the document.
        const first = list?.querySelector<HTMLElement>('.m7-card--more');
        if (first) {
          first.tabIndex = -1;
          first.focus({ preventScroll: true });
        }
        setDone(true);
      }}
    >
      {label}
      <ChevronDown className="h-4 w-4" aria-hidden="true" />
    </Button>
  );
}

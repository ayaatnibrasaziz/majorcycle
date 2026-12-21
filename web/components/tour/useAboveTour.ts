import { useEffect } from 'react';

/** While a pop-up is open over the tour, the tour steps behind it (tour.css). */
export function useAboveTour(open: boolean): void {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>('[data-tour-root]');
    if (!root || !open) return;
    root.dataset.support = 'open';
    document.documentElement.dataset.tourSupport = 'open';
    return () => {
      delete root.dataset.support;
      delete document.documentElement.dataset.tourSupport;
    };
  }, [open]);
}

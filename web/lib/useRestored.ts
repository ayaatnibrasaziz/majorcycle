import { useEffect } from 'react';

/**
 * Runs when the browser brings this page back exactly as it was left (Back from Stripe's
 * payment page, on most phones): nothing reloads, so a button still says "Redirecting…".
 */
export function useRestored(onRestored: () => void): void {
  useEffect(() => {
    const listener = (e: PageTransitionEvent) => {
      if (e.persisted) onRestored();
    };
    window.addEventListener('pageshow', listener);
    return () => window.removeEventListener('pageshow', listener);
  }, [onRestored]);
}

'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

/** The list could not be read. Never an empty list: that would say the stocks are gone. */
export function WatchlistUnavailable() {
  const router = useRouter();
  const [busy, start] = useTransition();
  return (
    <section className="card wl-plain wl-plain--card" role="alert" data-watch-unavailable>
      <b>We couldn’t load your watchlist</b>
      <p>Your stocks are safe. This is a problem at our end.</p>
      <button type="button" className="tool-btn" disabled={busy} onClick={() => start(() => router.refresh())}>
        {busy ? 'Trying…' : 'Try again'}
      </button>
    </section>
  );
}

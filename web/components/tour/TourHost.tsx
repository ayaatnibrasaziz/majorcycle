'use client';

import dynamic from 'next/dynamic';
import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { tourOpensItself, type TourGroup, type TourProgress } from '@/lib/tour/progress';
import { onTourRequested } from '@/lib/tour/store';
import { useHydrated } from '@/lib/useHydrated';

/** The tour's own code is fetched only when a tour opens: it costs every other page nothing. */
const Tour = dynamic(() => import('./Tour').then((m) => m.Tour), { ssr: false });

export interface TourSeed {
  progress: TourProgress | null;
  group: TourGroup;
}

export type TourSource = 'first' | 'resume' | 'replay';

/**
 * Decides whether the onboarding tour is open (docs/onboarding-plan.md): by itself for a
 * new account until it is finished or put off, and from Account → Take the tour for anyone.
 */
export function TourHost({ seed, freeLeft }: { seed: TourSeed; freeLeft: number | null }) {
  const pathname = usePathname();
  const search = useSearchParams();
  const hydrated = useHydrated();
  // The server's value is where the tour STARTS; from then on this tab knows better.
  const [progress, setProgress] = useState(seed.progress);
  const [open, setOpen] = useState<{ from: TourProgress; source: TourSource } | null>(null);
  const latest = useRef(progress);

  const onProgress = useCallback((p: TourProgress) => {
    latest.current = p;
  }, []);
  const onExit = useCallback(() => {
    setProgress(latest.current);
    setOpen(null);
  }, []);

  useEffect(
    () =>
      onTourRequested(() => {
        const p = latest.current;
        // "Finish later" carries on from where it stopped; otherwise from the beginning.
        const resume = p?.status === 'later';
        setOpen({
          from: resume ? { ...p, status: 'active', from: 'account' } : { status: 'active', step: 1, from: 'account' },
          source: resume ? 'resume' : 'replay',
        });
      }),
    [],
  );

  // A reader who signed up for a plan is taken to it first (`?plan=`), and one coming back
  // from Stripe reads what happened. The tour opens on the next page they go to.
  const onBilling = pathname === '/account' && ['plan', 'checkout', 'billing'].some((k) => search.has(k));
  const auto = hydrated && !onBilling && progress && tourOpensItself(progress) ? progress : null;
  if (!open && !auto) return null;
  return (
    <Tour
      key={open ? 'asked' : 'auto'}
      initial={open?.from ?? { ...auto!, status: 'active' }}
      source={open?.source ?? (auto!.status === 'due' ? 'first' : 'resume')}
      group={seed.group}
      freeLeft={freeLeft ?? 0}
      onProgress={onProgress}
      onExit={onExit}
    />
  );
}

'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { cameBackUnpaid } from '@/lib/checkoutMarker';
import { useRestored } from '@/lib/useRestored';

/** Fetched only for a reader who left Stripe's payment page: it costs everyone else nothing. */
const CheckoutQuestion = dynamic(() => import('./CheckoutQuestion').then((m) => m.CheckoutQuestion), { ssr: false });

export function CheckoutQuestionHost() {
  const pathname = usePathname();
  const [due, setDue] = useState(false);
  const look = useCallback(() => {
    if (cameBackUnpaid()) setDue(true);
  }, []);
  useEffect(() => {
    const id = window.setTimeout(look, 0);
    return () => window.clearTimeout(id);
  }, [look, pathname]);
  useRestored(look);
  return due ? <CheckoutQuestion /> : null;
}

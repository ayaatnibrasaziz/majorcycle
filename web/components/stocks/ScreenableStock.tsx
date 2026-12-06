'use client';

import { createContext, useContext, type ReactNode } from 'react';

/**
 * The stock a page is about, for the lock window's "try it free first" offer — set ONLY
 * when a free screen of "All stocks" would include it (an active company). A retired
 * company's page sets null, so the offer names no stock rather than promise one a screen
 * leaves out. Outside a stock page there is no provider and the value is null.
 */
const ScreenableStockContext = createContext<string | null>(null);

export function ScreenableStockProvider({ symbol, children }: { symbol: string | null; children: ReactNode }) {
  return <ScreenableStockContext.Provider value={symbol}>{children}</ScreenableStockContext.Provider>;
}

export function useScreenableStock(): string | null {
  return useContext(ScreenableStockContext);
}

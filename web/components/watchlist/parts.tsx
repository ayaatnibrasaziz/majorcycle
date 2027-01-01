import { marketLabel, tickerToUrlParts } from '@/lib/ticker';
import type { Market } from '@/lib/types';

/** "NVDA" + its market tag, and the company's name under it. */
export function StockName({ item, heading = false }: { item: { ticker: string; name: string; market: Market }; heading?: boolean }) {
  const Name = heading ? 'h2' : 'span';
  return (
    <span className="wl-name">
      <span className="wl-name-top">
        <b>{tickerToUrlParts(item.ticker).symbol}</b>
        <i>{marketLabel(item.market)}</i>
      </span>
      <Name className="wl-name-sub">{item.name}</Name>
    </span>
  );
}

/** The same switch as Drawdown | Profit on a stock page. */
export function ModeSwitch({ mode, onMode }: { mode: 'falls' | 'rises'; onMode: (m: 'falls' | 'rises') => void }) {
  return (
    <div className="overlay-toggle wl-switch" role="group" aria-label="Show">
      {(['falls', 'rises'] as const).map((m) => (
        <button key={m} type="button" className={m === mode ? 'ovl-btn active' : 'ovl-btn'} aria-pressed={m === mode} onClick={() => onMode(m)}>
          {m === 'falls' ? 'Falls' : 'Rises'}
        </button>
      ))}
    </div>
  );
}

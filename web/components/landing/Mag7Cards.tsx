import { signed1, type Mag7Row } from '@/lib/mag7';
import { HealthCell, OverallCell, ValuationCell } from './Mag7Table';
import { ShowAllSeven } from './ShowAllSeven';

/** How many cards a phone shows before "Show all seven". */
const PHONE_SHOWN = 3;

/**
 * The worked run as cards, below 1024px (simplify plan, Stage 7 — owner-approved
 * 10 Dec). The nine-column table was cut off at the side on every phone and tablet;
 * a card shows every figure without sideways scrolling, as the screener's own
 * Results cards do — and it is built from their classes (`.result-card*` in
 * globals.css), so a reader who signs up meets the same card.
 *
 * Tablet: all seven, two columns. Phone: the first three, then "Show all seven".
 * Not links and not buttons: the run is a photograph, and a click into `/stocks/…`
 * would bounce a stranger to a sign-in form (see Mag7Table).
 *
 * ⚠️ Without JavaScript a phone reader sees three cards and a button that does
 * nothing. Accepted, and stated: the desktop table with every row is in the same
 * HTML, so nothing is withheld from a crawler or a reader mode.
 *
 * ⚠️ A SERVER component on purpose: the landing is at its page-weight budget, and
 * as a client component every card, cell and helper shipped to the browser as code
 * (+9 KB on `/`, measured in CI). Only the button is a client component; it adds
 * the class that shows the rest.
 */
export function Mag7Cards({ rows }: { rows: Mag7Row[] }) {
  return (
    <div className="m7-cards-wrap" data-mag7-cards>
      <ul className="m7-cards" aria-label="The Magnificent Seven run">
        {rows.map((r, i) => (
          <li key={r.ticker} className={`result-card m7-card ${i >= PHONE_SHOWN ? 'm7-card--more' : ''}`}>
            <div className="result-card-head">
              <div className="min-w-0">
                <div className="result-card-ticker">{r.ticker}</div>
                <div className="result-card-name">{r.name}</div>
              </div>
              <div className="m7-card-overall">
                <OverallCell row={r} />
              </div>
            </div>
            <div className="result-card-stats">
              <Stat label="Health">
                <HealthCell row={r} />
              </Stat>
              <Stat label="Valuation">
                <ValuationCell row={r} />
              </Stat>
            </div>
            <div className="result-card-stats m7-card-cycle">
              <Stat label="Current DD%">{signed1(r.currentDrawdownPct)}</Stat>
              <Stat label="Typical DD%">{signed1(r.typicalDrawdownPct)}</Stat>
              <Stat label="Lower Bound%">{signed1(r.lowerBoundPct)}</Stat>
              <Stat label="Low points">{r.pullbackEvents}</Stat>
            </div>
          </li>
        ))}
      </ul>
      {rows.length > PHONE_SHOWN && (
        <ShowAllSeven label={`Show all ${rows.length === 7 ? 'seven' : rows.length}`} />
      )}
    </div>
  );
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="result-card-stat">
      <div className="result-card-stat-label">{label}</div>
      <div className="result-card-stat-val">{children}</div>
    </div>
  );
}

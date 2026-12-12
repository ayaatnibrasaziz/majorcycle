import { InfoTip } from '@/components/ui/InfoTip';
import { ReadMore } from '@/components/stocks/Fold';

interface Props {
  overview?: string | null;
}

/**
 * Company Overview card — first card of the Thesis section, below the Verdict.
 * Visual parity with `renderThesisSection()` in /reference/original-design.html
 * (lines 2647–2650). The reference's "Source: Yahoo Finance" subtitle is
 * intentionally omitted per design direction.
 *
 * Renders nothing when no overview text is available, so the section collapses
 * cleanly for tickers without a business summary.
 */
export function CompanyOverview({ overview }: Props) {
  const text = overview?.trim();
  if (!text) return null;

  return (
    <div className="card card--stack-base fade-in">
      <div className="card-header">
        <h3 className="card-title">
          Company Overview
          <InfoTip title="Company Overview">
            A plain-language summary of what the company does and how it makes
            money — useful background before reading the numbers below.
          </InfoTip>
        </h3>
      </div>
      <div className="card-body">
        {/* Three lines, then "Read more" on the live page (simplify plan, Stage 5). */}
        <ReadMore className="overview-text">{text}</ReadMore>
      </div>
    </div>
  );
}

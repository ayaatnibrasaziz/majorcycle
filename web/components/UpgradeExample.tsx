import {
  RATING_WEIGHTS,
  compositionRamp,
  scoreColor,
  tierColorVar,
  tierFromLabel,
  tierFromScore,
} from '@/lib/ratings';
import {
  EXAMPLE_AS_OF,
  EXAMPLE_REPORT_IMAGE,
  EXAMPLE_SCREEN,
  EXAMPLE_SCREEN_INPUT,
  EXAMPLE_STOCK,
  type ExampleKind,
  type ExampleRow,
} from '@/lib/upgradeExample';

/**
 * The worked example inside a locked window (owner-approved design, 2026-12-04).
 *
 * Drawn with the PRODUCT's own classes and colour helpers — `.score-num`,
 * `.tier-badge--N`, `.micro-bar`, `compositionRamp`, `scoreColor` — so the example
 * cannot drift from what a subscriber actually sees (CLAUDE.md 11m). The data is a
 * frozen snapshot from one date (lib/upgradeExample.ts), never the reader's stock.
 *
 * Layout rule for every example: nothing sits side by side that could be squeezed.
 * The Verdict's three price levels are rows (as on the real card on a phone), and the
 * Scorecard puts its bars UNDER the chart (owner, 2026-12-04), so a 320px phone and a
 * desktop dialog draw the same thing.
 */
export function UpgradeExample({ kind }: { kind: ExampleKind }) {
  const many = kind === 'run';
  return (
    <figure
      data-testid="upgrade-example"
      data-example={kind}
      className="mb-4 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-stripe)] p-3"
    >
      {/* Each half stays on one line; on the narrowest phones the date moves to a line
          of its own rather than both halves breaking mid-phrase (owner, 2026-12-04). */}
      <figcaption className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-[10px] font-semibold uppercase tracking-[0.6px] text-[var(--text-muted)]">
        <span className="whitespace-nowrap">
          {kind === 'report' ? 'Example · from the report' : many ? 'Example · five stocks' : 'Example'}
        </span>
        <span className="whitespace-nowrap">as of {EXAMPLE_AS_OF}</span>
      </figcaption>
      {/* CLAUDE.md #4: a rating needs its disclaimer in view without scrolling. The
          window's own line sits below the plan list, out of view on a phone, so the
          example carries it at the top. */}
      <p className="-mt-1.5 mb-2.5 text-[10.5px] text-[var(--text-muted)]">
        Information only — not financial advice.
      </p>
      {kind === 'overall' && <OverallExample />}
      {kind === 'health' && <HealthExample />}
      {kind === 'verdict' && <VerdictExample />}
      {kind === 'scorecard' && <ScorecardExample />}
      {kind === 'verdict-scorecard' && <VerdictScorecardExample />}
      {kind === 'report' && <ReportExample />}
      {kind === 'run' && <RunExample />}
    </figure>
  );
}

function CompanyLine() {
  return (
    <p className="text-[13px] font-bold text-[var(--text-primary)]">
      {EXAMPLE_STOCK.name}{' '}
      <span className="font-[family-name:var(--font-mono)] text-[11px] font-semibold text-[var(--text-muted)]">
        {EXAMPLE_STOCK.ticker}
      </span>
    </p>
  );
}

/** Score chip + tier badge, exactly as one Results row draws them. */
function ScoreAndBadge({ row }: { row: ExampleRow }) {
  return (
    <span className="score-row">
      <span className="score-num" style={{ background: scoreColor(row.overall) }}>
        {row.overall}
      </span>
      <span className={`tier-badge tier-badge--${tierFromLabel(row.label)}`}>{row.label}</span>
    </span>
  );
}

/** The 40/35/25 make-up of the Overall score, in three shades of its tier colour. */
function composition(row: ExampleRow) {
  const parts = [
    row.health * (RATING_WEIGHTS.health / 100),
    row.valuation * (RATING_WEIGHTS.valuation / 100),
    row.payoff * (RATING_WEIGHTS.payoff / 100),
  ];
  const total = parts.reduce((a, b) => a + b, 0) || 1;
  return { widths: parts.map((p) => (p / total) * 100), ramp: compositionRamp(row.overall) };
}

function CompositionBar({ row, wide = false }: { row: ExampleRow; wide?: boolean }) {
  const { widths, ramp } = composition(row);
  return (
    <div
      className="micro-bar"
      style={wide ? { width: '100%', height: 7 } : undefined}
      aria-hidden="true"
    >
      {widths.map((w, i) => (
        <div key={i} className="micro-seg" style={{ width: `${w}%`, background: ramp[i] }} />
      ))}
    </div>
  );
}

function OverallExample() {
  const { ramp } = composition(EXAMPLE_STOCK);
  const parts = [
    { label: 'Financial Health', value: EXAMPLE_STOCK.health },
    { label: 'Valuation', value: EXAMPLE_STOCK.valuation },
    { label: 'Cycle Payoff', value: EXAMPLE_STOCK.payoff },
  ];
  return (
    <div>
      <CompanyLine />
      <div className="my-2">
        <ScoreAndBadge row={EXAMPLE_STOCK} />
      </div>
      <CompositionBar row={EXAMPLE_STOCK} wide />
      <dl className="mt-2 grid grid-cols-3 gap-2">
        {parts.map((p, i) => (
          <div key={p.label} className="min-w-0">
            <dt className="flex items-center gap-1 text-[10.5px] leading-tight text-[var(--text-secondary)]">
              <span
                className="inline-block h-[9px] w-[9px] flex-shrink-0 rounded-[2px]"
                style={{ background: ramp[i] }}
                aria-hidden="true"
              />
              {p.label}
            </dt>
            {/* Whole numbers, as the owner asked: the bar shows the make-up, the
                decimals added nothing a reader could use. */}
            <dd className="mt-0.5 font-[family-name:var(--font-mono)] text-[13px] font-bold text-[var(--text-primary)]">
              {Math.round(p.value)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function PillarBars() {
  return (
    <ul className="flex flex-col gap-1.5">
      {EXAMPLE_STOCK.pillars.map((p) => {
        const color = tierColorVar(tierFromScore(p.score));
        return (
          <li key={p.label} className="grid grid-cols-[96px_1fr_28px] items-center gap-2 text-[11.5px]">
            <span className="truncate text-[var(--text-secondary)]">{p.label}</span>
            <span className="h-[6px] overflow-hidden rounded-[3px] bg-[var(--border)]" aria-hidden="true">
              <span className="block h-full rounded-[3px]" style={{ width: `${Math.max(p.score, 2)}%`, background: color }} />
            </span>
            <span className="text-right font-[family-name:var(--font-mono)] font-bold" style={{ color }}>
              {p.score}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function HealthExample() {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <CompanyLine />
        <p
          className="font-[family-name:var(--font-mono)] text-[24px] font-bold leading-none"
          style={{ color: scoreColor(EXAMPLE_STOCK.health) }}
        >
          {Math.round(EXAMPLE_STOCK.health)}
          <span className="text-[12px] text-[var(--text-muted)]">/100</span>
        </p>
      </div>
      <PillarBars />
    </div>
  );
}

function VerdictExample() {
  const v = EXAMPLE_STOCK.verdict;
  const tier = tierFromLabel(EXAMPLE_STOCK.label);
  const levels = [
    { label: 'Entry zone', value: `${v.entryLow} – ${v.entryHigh}`, active: true },
    { label: 'Reload level', value: v.reload, active: false },
    { label: 'Invalidation below', value: v.invalidation, active: false },
  ];
  return (
    <div
      className="rounded-[var(--radius-sm)] border-l-4 bg-[var(--bg-surface)] p-3"
      style={{ borderLeftColor: tierColorVar(tier) }}
    >
      <p className="text-[10px] font-semibold uppercase tracking-[0.6px] text-[var(--text-muted)]">
        MajorCycle verdict · {EXAMPLE_STOCK.ticker}
      </p>
      <p className="text-[20px] font-extrabold leading-tight" style={{ color: tierColorVar(tier) }}>
        {EXAMPLE_STOCK.label}
      </p>
      <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{v.confidence}</p>
      <ol className="mt-2 flex list-decimal flex-col gap-1 pl-4 text-[11.5px] leading-snug text-[var(--text-secondary)]">
        {v.points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ol>
      <dl className="mt-2.5 overflow-hidden rounded-[var(--radius-sm)] border border-[var(--border)]">
        {levels.map((l, i) => (
          <div
            key={l.label}
            className={`flex flex-wrap items-baseline justify-between gap-x-3 px-2.5 py-1.5 ${
              i > 0 ? 'border-t border-[var(--border)]' : ''
            }`}
            style={l.active ? { background: `var(--tint-tier-${tier})` } : undefined}
          >
            <dt
              className="text-[9.5px] font-semibold uppercase tracking-[0.5px]"
              style={{ color: l.active ? tierColorVar(tier) : 'var(--text-muted)' }}
            >
              {l.label}
            </dt>
            <dd className="font-[family-name:var(--font-mono)] text-[12.5px] font-bold text-[var(--text-primary)]">
              {l.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/**
 * A small radar of the five pillars, WITH its labels (owner, 2026-12-04: an unlabelled
 * shape "doesn't mean anything").
 *
 * ⚠️ Drawn at a FIXED size, never scaled to the width. The labels are HTML beside an
 * SVG (CLAUDE.md: a chart label is never `<text>` inside a scaled `<svg>`, where it
 * would shrink with the chart), and a fixed box means the words keep their size and
 * their place at every width. The box is 228px wide; the narrowest place it is ever
 * drawn is the example on a 320px phone, which leaves it about 230px since the window
 * gained its phone margin (2026-12-04) — measured, and
 * asserted by e2e/upgrade-example.spec.ts, which also checks no label leaves the
 * example or touches another.
 */
const RADAR = { w: 228, h: 134, cx: 108, cy: 76, r: 42 } as const;

function PillarRadar() {
  const n = EXAMPLE_STOCK.pillars.length;
  const at = (i: number, r: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return { x: RADAR.cx + Math.cos(a) * r, y: RADAR.cy + Math.sin(a) * r };
  };
  const pts = (r: (i: number) => number) =>
    EXAMPLE_STOCK.pillars.map((_, i) => {
      const p = at(i, r(i));
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    }).join(' ');
  return (
    <div
      data-testid="example-radar"
      className="relative mx-auto my-1.5"
      style={{ width: RADAR.w, height: RADAR.h }}
    >
      <svg width={RADAR.w} height={RADAR.h} className="absolute inset-0" aria-hidden="true">
        <g fill="none" stroke="var(--border)">
          <polygon points={pts(() => RADAR.r)} />
          <polygon points={pts(() => RADAR.r * 0.6)} />
        </g>
        <polygon
          data-radar-shape
          points={pts((i) => (Math.max(EXAMPLE_STOCK.pillars[i]!.score, 4) / 100) * RADAR.r)}
          fill="var(--brand-light)"
          stroke="var(--brand-mid)"
          strokeWidth={2}
        />
      </svg>
      {EXAMPLE_STOCK.pillars.map((p, i) => {
        const v = at(i, RADAR.r);
        // Each label sits just OUTSIDE its corner, aligned away from the chart.
        const dx = v.x - RADAR.cx;
        const dy = v.y - RADAR.cy;
        let style: React.CSSProperties;
        if (dy < -RADAR.r * 0.9) {
          style = { left: v.x, top: v.y - 6, transform: 'translate(-50%, -100%)' };
        } else if (dy > RADAR.r * 0.5) {
          style = { left: v.x + Math.sign(dx) * 10, top: v.y + 5, transform: 'translateX(-50%)' };
        } else if (dx > 0) {
          style = { left: v.x + 7, top: v.y, transform: 'translateY(-50%)' };
        } else {
          style = { left: v.x - 7, top: v.y, transform: 'translate(-100%, -50%)' };
        }
        return (
          <span
            key={p.label}
            data-radar-label
            className="absolute whitespace-nowrap text-[10.5px] font-semibold leading-none text-[var(--text-secondary)]"
            style={style}
          >
            {p.label}
          </span>
        );
      })}
    </div>
  );
}

function ScorecardExample() {
  return (
    <div>
      <CompanyLine />
      <PillarRadar />
      <PillarBars />
    </div>
  );
}

/**
 * The Stock page's ONE lock (simplify plan, Stage 5) stands for the Verdict and the
 * Scorecard together, so its example shows both: the verdict, then the five pillar
 * bars (the radar would make the window too tall for a phone).
 */
function VerdictScorecardExample() {
  return (
    <div className="flex flex-col gap-2.5">
      <VerdictExample />
      <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] p-3">
        <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.6px] text-[var(--text-muted)]">
          Scorecard · {EXAMPLE_STOCK.ticker}
        </p>
        <PillarBars />
      </div>
    </div>
  );
}

let reportExampleWarmed = false;

/**
 * Fetch the report example picture ahead of the click, so the locked window opens with
 * it already in the browser's cache. 31 KB, once per page, only for a reader who will
 * see the lock rather than download (StockTabs decides when).
 */
export function warmReportExample() {
  if (reportExampleWarmed || typeof window === 'undefined') return;
  reportExampleWarmed = true;
  const img = new Image();
  img.decoding = 'async';
  img.src = EXAMPLE_REPORT_IMAGE.src;
}

function ReportExample() {
  return (
    <div className="overflow-hidden rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)]">
      {/* A plain <img>, not next/image: this component is reachable from the offline
          report's bundle (KpiStrip → PremiumLock → UpgradeDialog), and next/image reads
          server settings a downloaded file must never reference (audit 5A-138). The
          file is already a small WebP sized for this box. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={EXAMPLE_REPORT_IMAGE.src}
        width={EXAMPLE_REPORT_IMAGE.width}
        height={EXAMPLE_REPORT_IMAGE.height}
        // Eager, not lazy: this is only ever drawn inside an OPEN window, where lazy
        // only delayed the request until after the window had appeared (owner,
        // 2026-12-05). StockTabs warms it before the click (warmReportExample).
        loading="eager"
        fetchPriority="high"
        decoding="async"
        alt={`Part of a downloaded MajorCycle report for ${EXAMPLE_STOCK.name}: price, rating and scores`}
        className="h-auto w-full"
      />
    </div>
  );
}

function RankedRows({ rows }: { rows: readonly ExampleRow[] }) {
  return (
    <ol className="flex flex-col">
      {rows.map((r, i) => (
        <li
          key={r.ticker}
          className={`flex items-center gap-2.5 py-1.5 ${i > 0 ? 'border-t border-[var(--border)]' : ''}`}
        >
          <span className="w-3 font-[family-name:var(--font-mono)] text-[11px] text-[var(--text-muted)]">{i + 1}</span>
          <span className="w-[46px] font-[family-name:var(--font-mono)] text-[11.5px] font-bold text-[var(--text-primary)]">
            {r.ticker}
          </span>
          <span className="score-stack">
            <ScoreAndBadge row={r} />
          </span>
        </li>
      ))}
    </ol>
  );
}

function RunExample() {
  return (
    <div>
      <ul className="flex flex-wrap gap-1.5" aria-label="Tickers in">
        {EXAMPLE_SCREEN_INPUT.map((t) => (
          <li
            key={t}
            className="rounded-full border border-[var(--border)] bg-[var(--bg-surface)] px-2 py-0.5 font-[family-name:var(--font-mono)] text-[10.5px] font-semibold text-[var(--text-secondary)]"
          >
            {t}
          </li>
        ))}
      </ul>
      <p className="my-1.5 text-center text-[11px] text-[var(--text-muted)]">↓ one run, ranked ↓</p>
      <RankedRows rows={EXAMPLE_SCREEN.slice(0, 3)} />
      <p className="mt-1 text-[10.5px] text-[var(--text-muted)]">…and the rest of the list.</p>
    </div>
  );
}

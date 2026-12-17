'use client';

import { CHART_CHROME, CHART_INK, CYCLE_EVENT_MARKER, DRAWDOWN, PROFIT } from '@/lib/chartTheme';
import { useEffect, useMemo, useRef, useState } from 'react';
import { InfoTip } from '@/components/ui/InfoTip';
import {
  ColorType,
  CrosshairMode,
  createChart,
  LineStyle,
  type IChartApi,
  type ISeriesApi,
  type Time,
} from 'lightweight-charts';
import { edgeSafeTickFormatter } from '@/lib/chartTicks';

import {
  createSyncSource,
  emitCrosshairSync,
  subscribeDrawdownFocus,
  type DrawdownFocus,
  emitTimeRangeSync,
  subscribeCrosshairSync,
  subscribeTimeRangeSync,
  timeToMs,
} from '@/lib/chartSync';
import { CHART_RIGHT_AXIS_WIDTH } from '@/lib/format';
import { CONFIDENCE_TIERS, HIGH_CONFIDENCE_FROM } from '@/lib/ratingDefinition';
import type { CycleAnalysisFree, PriceBar } from '@/lib/types';

type Mode = 'drawdown' | 'profit';

type DataPoint = { time: Time; value: number };

// The rolling window MUST match the preset the cycle was computed with
// (Short 63 / Medium 252 / Long 756 bars), otherwise the plotted curve sits on
// a different basis than the engine's Typical/Bound lines and Current stat that
// are overlaid on it. The window comes from cycle.params.lookbackBars.
function computeDrawdown(bars: PriceBar[], lookback: number): DataPoint[] {
  const result: DataPoint[] = [];
  for (let i = 0; i < bars.length; i++) {
    const start = Math.max(0, i - lookback + 1);
    let peak = -Infinity;
    for (let j = start; j <= i; j++) {
      const h = bars[j]!.high;
      if (h > peak) peak = h;
    }
    const b = bars[i]!;
    result.push({ time: b.date as Time, value: +((b.close - peak) / peak * 100).toFixed(2) });
  }
  return result;
}

function computeProfit(bars: PriceBar[], lookback: number): DataPoint[] {
  const result: DataPoint[] = [];
  for (let i = 0; i < bars.length; i++) {
    const start = Math.max(0, i - lookback + 1);
    let trough = Infinity;
    for (let j = start; j <= i; j++) {
      const l = bars[j]!.low;
      if (l < trough) trough = l;
    }
    const b = bars[i]!;
    result.push({ time: b.date as Time, value: +((b.close - trough) / trough * 100).toFixed(2) });
  }
  return result;
}

function findPivotLows(series: DataPoint[], left = 5, right = 5): DataPoint[] {
  const pivots: DataPoint[] = [];
  for (let i = left; i < series.length - right; i++) {
    const val = series[i]!.value;
    let ok = true;
    for (let j = 1; j <= left; j++) {
      if (series[i - j]!.value <= val) { ok = false; break; }
    }
    if (!ok) continue;
    for (let j = 1; j <= right; j++) {
      if (series[i + j]!.value <= val) { ok = false; break; }
    }
    if (ok) pivots.push({ time: series[i + right]!.time, value: val });
  }
  return pivots;
}

function findPivotHighs(series: DataPoint[], left = 5, right = 5): DataPoint[] {
  const pivots: DataPoint[] = [];
  for (let i = left; i < series.length - right; i++) {
    const val = series[i]!.value;
    let ok = true;
    for (let j = 1; j <= left; j++) {
      if (series[i - j]!.value >= val) { ok = false; break; }
    }
    if (!ok) continue;
    for (let j = 1; j <= right; j++) {
      if (series[i + j]!.value >= val) { ok = false; break; }
    }
    if (ok) pivots.push({ time: series[i + right]!.time, value: val });
  }
  return pivots;
}

function fmt(n: number, d = 1): string {
  return n.toFixed(d);
}

interface Props {
  priceBars: PriceBar[];
  /**
   * FREE tier (F3 Step 10): this chart reads only descriptive cycle fields —
   * the bands (typical/bound), current position and event counts — never a score.
   * Typed to the free shape so it renders identically for a free viewer, and so
   * a future premium field can't be added here without the type complaining.
   */
  cycle: CycleAnalysisFree;
}

export function DrawdownOverlay({ priceBars, cycle }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef     = useRef<IChartApi | null>(null);
  const mainSeriesRef = useRef<ISeriesApi<'Area'> | null>(null);
  const valueAtRef    = useRef<Map<string, number>>(new Map());
  const applyingRemoteRef = useRef(false);
  const applyingRemoteRangeRef = useRef(false);
  /** The price chart's last range, re-applied when this chart's width changes. */
  const lastRemoteRangeRef = useRef<{ from: Time; to: Time } | null>(null);
  const syncSourceRef = useRef<symbol | null>(null);
  if (syncSourceRef.current === null) syncSourceRef.current = createSyncSource();
  const [mode, setMode] = useState<Mode>('drawdown');
  const typSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const boundSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  // What the onboarding tour is talking about, if it is running (lib/chartSync.ts).
  const focusRef = useRef<DrawdownFocus>(null);
  const [gap, setGap] = useState<{ top: number; height: number; right: number } | null>(null);

  // Match the engine's window + pivot confirmation to the active preset so the
  // curve, its markers, and the overlaid Typical/Bound/Current values all agree.
  const lookback = cycle.params.lookbackBars;
  const pivotBars = cycle.params.pivotBars ?? 5;

  const ddSeries = useMemo(() => computeDrawdown(priceBars, lookback), [priceBars, lookback]);
  const prSeries = useMemo(() => computeProfit(priceBars, lookback),  [priceBars, lookback]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || priceBars.length === 0) return;

    if (chartRef.current) {
      try { chartRef.current.remove(); } catch { /* ignore */ }
      chartRef.current = null;
    }

    const isDD        = mode === 'drawdown';
    const series      = isDD ? ddSeries : prSeries;
    // Drawdown-mode colours come from the shared `DRAWDOWN` palette so the Learn
    // figures that illustrate this chart cannot drift from it (audit 5A-064).
    // Profit mode keeps its own direction greens — a separate rule (design-system §5).
    const lineColor   = isDD ? DRAWDOWN.line : PROFIT.line;
    const topColor    = isDD ? 'rgba(178,34,34,.01)'  : PROFIT.fill;
    const bottomColor = isDD ? DRAWDOWN.fill : PROFIT.fade;
    const boundColor  = isDD ? DRAWDOWN.bound : PROFIT.bound;
    const typLine     = isDD ? cycle.typicalDrawdown  : cycle.typicalProfit;
    const boundLine   = isDD ? cycle.lowerBound       : cycle.upperBound;

    const chart = createChart(el, {
      width: el.clientWidth,
      height: 200,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: CHART_INK,
        fontFamily: "'JetBrains Mono', monospace",
      },
      grid: {
        vertLines: { color: CHART_CHROME.grid },
        horzLines: { color: CHART_CHROME.grid },
      },
      crosshair: {
        mode: CrosshairMode.Magnet,
        vertLine: { color: CHART_CHROME.crosshair, width: 1, style: 2, labelBackgroundColor: CHART_CHROME.crosshairLabel },
        horzLine: { color: CHART_CHROME.crosshair, width: 1, style: 2, labelBackgroundColor: CHART_CHROME.crosshairLabel },
      },
      rightPriceScale: {
        borderColor: CHART_CHROME.axis,
        textColor: CHART_INK,
        minimumWidth: CHART_RIGHT_AXIS_WIDTH,
      },
      // Pin both edges so this overlay (and the Price chart, which does the same)
      // can't scroll past the data into empty whitespace — that desynced the two
      // charts because setVisibleRange can't reproduce an out-of-data range.
      timeScale: {
        borderColor: CHART_CHROME.axis, timeVisible: false, secondsVisible: false, fixLeftEdge: true, fixRightEdge: true,
        // No date label half-cut by the price scale at the right edge (lib/chartTicks.ts).
        tickMarkFormatter: edgeSafeTickFormatter(() => chartRef.current),
      },
      handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
      handleScale: { mouseWheel: true, pinch: true, axisPressedMouseMove: false },
    });
    chartRef.current = chart;

    const mainSeries = chart.addAreaSeries({
      lineColor,
      lineWidth: 2,
      topColor,
      bottomColor,
      invertFilledArea: isDD,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: true,
    });
    mainSeries.setData(series);
    mainSeriesRef.current = mainSeries;
    // Crosshair-sync lookup: trading day → drawdown/profit value.
    valueAtRef.current = new Map(series.map((p) => [String(p.time), p.value]));

    typSeriesRef.current = null;
    boundSeriesRef.current = null;
    if (typLine !== null) {
      typSeriesRef.current = chart.addLineSeries({
        // Lightweight Charts paints the price-scale label in the series colour,
        // so this is a dashed line AND its own text. 2.38:1 either way.
        // ⚠️ DRAWDOWN.avg, not INK.neutral: this is the stock's AVERAGE fall, a
        // reference value, and INK.neutral became the gold "middling verdict" on
        // 2026-09-10. The two used to be one token and the owner asked for the
        // typical figure to stay grey, matching the rule this line draws.
        color: DRAWDOWN.avg,
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        priceLineVisible: false,
        // ⚠️ The name only, not "Avg -58.5%" (beta review B-20): the axis label beside it
        // already prints the value, so the pair read "Avg -58.5%  -58.54" and on a phone
        // covered two ticks of the scale. (The chart library draws a line's name only
        // together with its axis label, so the label itself has to stay.)
        lastValueVisible: true,
        title: 'Avg',
      });
      typSeriesRef.current.setData(series.map(p => ({ time: p.time, value: typLine })));
    }

    if (boundLine !== null) {
      boundSeriesRef.current = chart.addLineSeries({
        color: boundColor,
        lineWidth: 1,
        lineStyle: LineStyle.LargeDashed,
        priceLineVisible: false,
        lastValueVisible: true,
        title: isDD ? 'Low' : 'High',
      });
      boundSeriesRef.current.setData(series.map(p => ({ time: p.time, value: boundLine })));
    }

    // Mark only the pivots the engine counts as cycle "events" — i.e. those that
    // cross the active preset's threshold (Short −3 / Medium −5 / Long −8, and the
    // mirror on the profit side). Marking every pivot would draw more arrows than
    // the "Events" stat reports and sit on a different basis than the Typical/Bound
    // lines (which are the mean / extreme of these same threshold-crossing events).
    const pivots = isDD
      ? findPivotLows(series, pivotBars, pivotBars).filter((p) => p.value < cycle.params.pullbackThreshold)
      : findPivotHighs(series, pivotBars, pivotBars).filter((p) => p.value > cycle.params.profitThreshold);
    if (pivots.length > 0) {
      mainSeries.setMarkers(pivots.map(p => ({
        time: p.time,
        position: isDD ? ('belowBar' as const) : ('aboveBar' as const),
        color: CYCLE_EVENT_MARKER,
        shape: isDD ? ('arrowUp' as const) : ('arrowDown' as const),
        text: '',
        size: 0.8,
      })));
    }

    chart.timeScale().fitContent();

    // ── The onboarding tour's emphasis: one reference line forward, the other back, or
    //    the distance from today's fall to the deepest one shaded. Nothing without it. ──
    let gapTimer = 0;
    const applyFocus = (focus: DrawdownFocus) => {
      focusRef.current = focus;
      const style = (s: ISeriesApi<'Line'> | null, color: string, dash: LineStyle, on: boolean, dim: boolean) =>
        s?.applyOptions({
          color: dim ? `${color}55` : color,
          lineWidth: on ? 3 : 1,
          lineStyle: on ? LineStyle.Solid : dash,
        });
      style(typSeriesRef.current, DRAWDOWN.avg, LineStyle.Dashed, focus === 'typical', focus === 'low');
      style(boundSeriesRef.current, boundColor, LineStyle.LargeDashed, focus === 'low', focus === 'typical');
      window.clearInterval(gapTimer);
      const measure = () => {
        const from = mainSeries.priceToCoordinate(isDD ? cycle.currentDrawdownPct : cycle.currentProfitPct);
        const to = boundLine !== null ? mainSeries.priceToCoordinate(boundLine) : null;
        const next =
          focus === 'gap' && isDD && from !== null && to !== null && to > from
            ? { top: Math.round(from), height: Math.round(to - from), right: chart.priceScale('right').width() }
            : null;
        setGap((g) =>
          g?.top === next?.top && g?.height === next?.height && g?.right === next?.right ? g : next,
        );
      };
      measure();
      // The scale settles over a few frames and moves with the visible range, so the
      // shading is re-measured while it is shown.
      if (focus === 'gap') gapTimer = window.setInterval(measure, 200);
    };
    applyFocus(focusRef.current);
    const unsubFocus = subscribeDrawdownFocus(applyFocus);

    // ⚠️ A width change keeps the PRICE chart's range. On its own the chart keeps its
    // bar spacing, so narrowing a 1Y view to a phone showed only the last few weeks
    // ("Nov") under a price chart showing the year (found in the downloaded report,
    // 12 Dec 2026). Re-applied quietly, so this chart does not broadcast the change.
    let lastW = el.clientWidth;
    const ro = new ResizeObserver(() => {
      const c = chartRef.current;
      if (!c || el.clientWidth === lastW) return;
      lastW = el.clientWidth;
      c.applyOptions({ width: el.clientWidth });
      // A frame later: the chart takes its new width on the next paint, and a range set
      // before that is fitted to the old width.
      applyingRemoteRangeRef.current = true;
      requestAnimationFrame(() => {
        const r = lastRemoteRangeRef.current;
        if (r && chartRef.current) {
          try { chartRef.current.timeScale().setVisibleRange(r); } catch { /* best effort */ }
        }
        requestAnimationFrame(() => { applyingRemoteRangeRef.current = false; });
      });
    });
    ro.observe(el);

    // ── Crosshair sync with the other date-axis chart (Price chart) ──
    const sourceId = syncSourceRef.current!;
    chart.subscribeCrosshairMove((param) => {
      if (applyingRemoteRef.current) return;
      emitCrosshairSync((param.time as Time) ?? null, sourceId);
    });
    const unsubSync = subscribeCrosshairSync((time, source) => {
      if (source === sourceId) return;
      const c = chartRef.current;
      const s = mainSeriesRef.current;
      if (!c || !s) return;
      applyingRemoteRef.current = true;
      try {
        if (time == null) {
          c.clearCrosshairPosition();
        } else {
          const v = valueAtRef.current.get(String(time));
          if (v != null) c.setCrosshairPosition(v, time, s);
          else c.clearCrosshairPosition();
        }
      } catch {
        /* sync is best-effort; never break the chart */
      } finally {
        applyingRemoteRef.current = false;
      }
    });

    // ── Visible date-range sync — adopt the Price chart's range ──
    chart.timeScale().subscribeVisibleTimeRangeChange((range) => {
      // The first date in view, for e2e/stock-tabs.spec.ts (the chart is a canvas).
      if (range) el.dataset.visibleFrom = String(range.from);
      if (applyingRemoteRangeRef.current || !range) return;
      emitTimeRangeSync({ from: range.from, to: range.to }, sourceId);
    });
    const unsubRange = subscribeTimeRangeSync((range, source) => {
      if (source === sourceId) return;
      const c = chartRef.current;
      if (!c) return;
      lastRemoteRangeRef.current = { from: range.from, to: range.to };
      // Skip if already roughly in sync (~2% tolerance) — absorbs the charts'
      // small margin differences so the sync settles in one step.
      const cur = c.timeScale().getVisibleRange();
      if (cur) {
        const span = Math.abs(timeToMs(range.to) - timeToMs(range.from)) || 1;
        const tol = span * 0.02;
        if (Math.abs(timeToMs(cur.from) - timeToMs(range.from)) < tol &&
            Math.abs(timeToMs(cur.to) - timeToMs(range.to)) < tol) return;
      }
      applyingRemoteRangeRef.current = true;
      try { c.timeScale().setVisibleRange(range); } catch { /* best effort */ }
      // Reset on the next frame so the (async) range-change event that
      // setVisibleRange triggers is also suppressed — prevents echo drift.
      requestAnimationFrame(() => { applyingRemoteRangeRef.current = false; });
    });

    return () => {
      ro.disconnect();
      unsubSync();
      unsubRange();
      unsubFocus();
      window.clearInterval(gapTimer);
      mainSeriesRef.current = null;
      if (chartRef.current) {
        try { chartRef.current.remove(); } catch { /* ignore */ }
        chartRef.current = null;
      }
    };
  }, [mode, priceBars, ddSeries, prSeries, cycle, pivotBars]);

  const isDD       = mode === 'drawdown';
  const currentVal = isDD ? cycle.currentDrawdownPct  : cycle.currentProfitPct;
  const typicalVal = isDD ? cycle.typicalDrawdown      : cycle.typicalProfit;
  const boundVal   = isDD ? cycle.lowerBound           : cycle.upperBound;
  const eventsVal  = isDD ? cycle.totalPullbackEvents  : cycle.totalProfitEvents;

  return (
    <div
      className="card card--stack-snug"
      // Free cycle figures, for the onboarding tour (components/tour/) to read and for tests.
      data-drawdown-card={mode}
      data-current={cycle.currentDrawdownPct}
      data-typical={cycle.typicalDrawdown ?? undefined}
      data-low={cycle.lowerBound ?? undefined}
      data-rise={cycle.typicalProfit ?? undefined}
      data-first={priceBars[0]?.date}
      data-last={priceBars[priceBars.length - 1]?.date}
    >
      <div className="card-header">
        <h3 className="card-title">
          {isDD ? 'Drawdown Analysis' : 'Profit Recovery'}
          <InfoTip title={isDD ? 'Drawdown Analysis' : 'Profit Recovery'}>
            {isDD
              ? 'The heart of the Major Cycle. The shaded curve shows how far the price has dropped from its recent high over time. The reference lines mark this stock’s typical dip and its deepest dips — when today’s drawdown approaches the typical level, it has historically been an attractive zone.'
              : 'The flip side of the drawdown. The shaded curve shows how far the price has risen from its recent low. The reference lines mark this stock’s typical recovery and its strongest historical bounces.'}
          </InfoTip>
        </h3>
        <div className="overlay-toggle">
          <button
            className={`ovl-btn${isDD ? ' active' : ''}`}
            data-mode="drawdown"
            onClick={() => setMode('drawdown')}
            aria-pressed={isDD}
          >
            <svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M1.5 2.5 6 7l2-2 2.5 2.5" />
              <path d="M10.5 5v3h-3" />
            </svg>
            Drawdown
          </button>
          <button
            className={`ovl-btn${!isDD ? ' active' : ''}`}
            data-mode="profit"
            onClick={() => setMode('profit')}
            aria-pressed={!isDD}
          >
            <svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M1.5 9.5 6 5l2 2 2.5-2.5" />
              <path d="M10.5 7V4h-3" />
            </svg>
            Profit
          </button>
        </div>
      </div>
      <div className="card-body card-body--chart">
        <div className="chart-canvas-wrap chart-h-sm">
          <div ref={containerRef} data-drawdown-chart style={{ width: '100%', height: '100%' }} />
          {gap && (
            <div
              aria-hidden="true"
              data-drawdown-gap
              className="drawdown-gap"
              style={{ top: gap.top, height: gap.height, right: gap.right }}
            />
          )}
        </div>
        <div className="stats-row stats-row--below stat-strip">
          {/* All four figures in BOTH modes, under the chart (owner, 12 Dec): the
              chart reads against them, and the Drawdown and Profit views must match.
              Stage 5 had dropped Current and Typical in Drawdown mode as repeats of
              the figures above the tabs. */}
          <div
            className="stat-pill"
            title={isDD
              ? `Current Drawdown — How far the stock has fallen from its recent ${lookback}-day peak. A deeper negative number means a bigger pullback. Larger dips (near Typical) often represent better entry opportunities.`
              : `Current Profit Recovery — How far above the recent ${lookback}-day trough the stock is sitting right now. A larger number means more recovery has already occurred.`}
          >
            <div className="stat-pill-label">Current</div>
            <div className={`stat-pill-val ${isDD ? 'red' : 'green'}`}>{fmt(currentVal)}%</div>
          </div>
          <div
            className="stat-pill"
            title={isDD
              ? 'Typical Drawdown (Historical Average) — The average pullback depth across all historical cycles. When Current ≤ Typical, the stock is at or beyond its usual dip — historically an attractive entry zone.'
              : 'Typical Profit Recovery (Historical Average) — The average recovery gain across all historical profit cycles. When Current ≥ Typical, the stock may be nearing an exit zone.'}
          >
            <div className="stat-pill-label">Typical</div>
            {/* ⚠️ `reference`, not `amber`. This is the same number the chart
                draws its grey dashed rule at, and it used to render in a third
                colour again in the KPI tile above — one figure, three colours
                (audit 2026-09-10). They now share one token. */}
            <div className="stat-pill-val reference">{typicalVal !== null ? `${fmt(typicalVal)}%` : '—'}</div>
          </div>
          <div
            className="stat-pill"
            // The bounds are the EXTREMES of the recorded history, not a band a live
            // move stays inside — so neither may claim the level is rarely breached.
            // This said "Stocks rarely breach this level", which is the same factual
            // error PR #90 corrected on the Results table tooltips; one screen was
            // fixed and this one was not (CLAUDE.md 11c). The two screens keep their
            // own voice by owner decision — only the factual clause is shared.
            //
            // ⚠️ AND IT WAS WRONG A SECOND WAY, for a further eight days (audit F-001).
            // The last clause read "risk/reward is very favourable" — a recommendation
            // to buy, breaching non-negotiable #12 / decision #24. It now says where the
            // price SITS and stops. Note the two branches are finally symmetric: deepest
            // point of its recorded history / top of its historical range. The Upper
            // Bound had always been phrased that way; only the Lower one editorialised,
            // which is why nothing looked odd — a tooltip that gives advice reads as
            // helpful, and no guard reads a `title` attribute. See no-advice-copy.spec.ts.
            title={isDD
              ? 'Lower Bound — The deepest drawdown ever recorded for this stock across all historical cycles. A still-forming dip can run below it. If Current approaches Lower Bound, the stock is near the deepest point of its recorded history.'
              : 'Upper Bound — The highest profit recovery peak ever recorded across all historical cycles. A still-forming rally can run above it. If Current approaches Upper Bound, the stock is near the top of its historical range.'}
          >
            <div className="stat-pill-label">{isDD ? 'Lower Bound' : 'Upper Bound'}</div>
            <div className={`stat-pill-val ${isDD ? 'red' : 'green'}`}>{boundVal !== null ? `${fmt(boundVal)}%` : '—'}</div>
          </div>
          <div
            className="stat-pill"
            // ⚠️ "distinct cycles" until 2026-10-10, which they are not: each is a LOW
            // POINT of the curve past the threshold, and one long fall holds several
            // (Apple: 611 on Medium, about 173 separate falls). Owner: call them low points.
            title={isDD
              ? `Low points — how many times the drawdown curve bottomed out past this horizon's ${cycle.params.pullbackThreshold}% threshold across the full price history. One long fall can hold several. More low points means a larger sample behind the Typical and Bound levels; ${HIGH_CONFIDENCE_FROM}+ (about ${CONFIDENCE_TIERS[0].years} years) gives High confidence.`
              : `High points — how many times the recovery curve peaked past this horizon's +${cycle.params.profitThreshold}% threshold across the full price history. One long rise can hold several. More high points means a larger sample behind the Typical and Bound levels.`}
          >
            <div className="stat-pill-label">{isDD ? 'Low points' : 'High points'}</div>
            <div className="stat-pill-val">{eventsVal}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

'use client';

import { CANDLE, CHART_CHROME, CHART_INK } from '@/lib/chartTheme';
import { useEffect, useRef, useState, type ReactNode } from 'react';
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

import { CHART_RIGHT_AXIS_WIDTH } from '@/lib/format';
import {
  createSyncSource,
  emitCrosshairSync,
  emitTimeRangeSync,
  onStockTabShown,
  subscribeCrosshairSync,
  subscribeTimeRangeSync,
  timeToMs,
} from '@/lib/chartSync';
import type { PriceBar } from '@/lib/types';
import { tickerToUrlParts } from '@/lib/ticker';

type Range = '1y' | '3y' | 'max';

// Per design-system §5: 50 DMA = brand-bright solid, 200 DMA = brand-deep dashed.
// (LWC line widths are integers, so the §5 "1.5px" renders as 2 — its closest value.)
const SMA_50_COLOR  = '#2E7DE8';
const SMA_200_COLOR = '#1A3A6E';

function computeSMA(bars: PriceBar[], period: number): { time: Time; value: number }[] {
  const result: { time: Time; value: number }[] = [];
  for (let i = period - 1; i < bars.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += bars[j]!.close;
    result.push({ time: bars[i]!.date as Time, value: sum / period });
  }
  return result;
}

function rangeStartDate(range: Range): string | null {
  if (range === 'max') return null;
  const d = new Date();
  if (range === '1y') d.setFullYear(d.getFullYear() - 1);
  else d.setFullYear(d.getFullYear() - 3);
  return d.toISOString().slice(0, 10);
}

interface Props {
  priceBars: PriceBar[];
  ticker: string;
  /** The figure row above the chart: Technical Levels, computed on the server. */
  figures?: ReactNode;
}

export function PriceChart({ priceBars, ticker, figures }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef     = useRef<IChartApi | null>(null);
  const sma50Ref     = useRef<ISeriesApi<'Line'> | null>(null);
  const sma200Ref    = useRef<ISeriesApi<'Line'> | null>(null);
  const candleRef    = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const valueAtRef   = useRef<Map<string, number>>(new Map());
  const applyingRemoteRef = useRef(false);
  const applyingRemoteRangeRef = useRef(false);
  const syncSourceRef = useRef<symbol | null>(null);
  if (syncSourceRef.current === null) syncSourceRef.current = createSyncSource();

  const [range,   setRange]   = useState<Range>('1y');
  const applyRangeRef = useRef<(() => void) | null>(null);
  const [show50,  setShow50]  = useState(true);
  const [show200, setShow200] = useState(true);

  // ── Build chart once on mount (data never filtered — range only pans the view) ──
  useEffect(() => {
    const el = containerRef.current;
    if (!el || priceBars.length === 0) return;

    if (chartRef.current) {
      try { chartRef.current.remove(); } catch { /* ignore */ }
    }
    chartRef.current = null;
    sma50Ref.current  = null;
    sma200Ref.current = null;

    const chart = createChart(el, {
      width: el.clientWidth,
      height: 300,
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
      // fixLeftEdge/fixRightEdge stop scrolling past the first/last bar into
      // empty whitespace. The Drawdown overlay shares this exact date extent but
      // can't follow a range that runs into no-data space (setVisibleRange clamps
      // to the data edge), which desynced the two charts. Pinning both edges
      // keeps them locked together.
      timeScale: {
        borderColor: CHART_CHROME.axis, timeVisible: false, secondsVisible: false, fixLeftEdge: true, fixRightEdge: true,
        // No date label half-cut by the price scale at the right edge (lib/chartTicks.ts).
        tickMarkFormatter: edgeSafeTickFormatter(() => chartRef.current),
      },
      handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
      handleScale: { mouseWheel: true, pinch: true, axisPressedMouseMove: false },
    });
    chartRef.current = chart;

    // All candlestick data — no date filtering
    const candleSeries = chart.addCandlestickSeries({
      upColor: '#228B22', downColor: '#B22222',
      borderUpColor: CANDLE.up, borderDownColor: CANDLE.down,
      wickUpColor: CANDLE.up, wickDownColor: CANDLE.down,
      borderVisible: true, priceLineVisible: false,
    });
    candleSeries.setData(
      priceBars.map((b) => ({
        time: b.date as Time, open: b.open, high: b.high, low: b.low, close: b.close,
      })),
    );
    candleRef.current = candleSeries;

    // Crosshair-sync lookup: trading day → close (the target price the synced
    // crosshair snaps its horizontal line to on this chart).
    valueAtRef.current = new Map(priceBars.map((b) => [b.date, b.close]));

    const sma50Data = computeSMA(priceBars, 50);
    if (sma50Data.length > 0) {
      sma50Ref.current = chart.addLineSeries({
        color: SMA_50_COLOR, lineWidth: 2,
        priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false,
      });
      sma50Ref.current.setData(sma50Data);
    }

    const sma200Data = computeSMA(priceBars, 200);
    if (sma200Data.length > 0) {
      sma200Ref.current = chart.addLineSeries({
        color: SMA_200_COLOR, lineWidth: 2, lineStyle: LineStyle.Dashed,
        priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false,
      });
      sma200Ref.current.setData(sma200Data);
    }

    // Set initial viewport to 1Y
    const fromStr = rangeStartDate('1y');
    const lastBar = priceBars[priceBars.length - 1]!;
    if (fromStr) {
      chart.timeScale().setVisibleRange({ from: fromStr as Time, to: lastBar.date as Time });
    } else {
      chart.timeScale().fitContent();
    }

    // A width change keeps the chosen range (1Y stays one year): the chart on its own
    // keeps its bar spacing, so a wider window showed years more while 1Y stayed lit.
    let lastW = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (!chartRef.current || el.clientWidth === lastW) return;
      lastW = el.clientWidth;
      chartRef.current.applyOptions({ width: el.clientWidth });
      applyRangeRef.current?.();
    });
    ro.observe(el);

    // ── Crosshair sync with the other date-axis chart (Drawdown overlay) ──
    const sourceId = syncSourceRef.current!;
    chart.subscribeCrosshairMove((param) => {
      if (applyingRemoteRef.current) return;
      emitCrosshairSync((param.time as Time) ?? null, sourceId);
    });
    const unsubSync = subscribeCrosshairSync((time, source) => {
      if (source === sourceId) return;
      const c = chartRef.current;
      const s = candleRef.current;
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

    // ── Visible date-range sync (the Price chart is the initial authority) ──
    chart.timeScale().subscribeVisibleTimeRangeChange((range) => {
      // The first date in view, on the element, for e2e/stock-tabs.spec.ts: the chart
      // paints to a canvas, so this is the one place a test can read the range from.
      if (range) el.dataset.visibleFrom = String(range.from);
      if (applyingRemoteRangeRef.current || !range) return;
      emitTimeRangeSync({ from: range.from, to: range.to }, sourceId);
    });
    const unsubRange = subscribeTimeRangeSync((range, source) => {
      if (source === sourceId) return;
      const c = chartRef.current;
      if (!c) return;
      // Already roughly in sync? Skip. A tolerance (~2% of the span) absorbs the
      // small margin differences between the two charts, so the sync settles in
      // one step instead of drifting inward on every echo.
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
    // Broadcast the current (initial 1Y) range so the Drawdown overlay adopts it.
    const r0 = chart.timeScale().getVisibleRange();
    if (r0) emitTimeRangeSync({ from: r0.from, to: r0.to }, sourceId);

    return () => {
      ro.disconnect();
      unsubSync();
      unsubRange();
      sma50Ref.current  = null;
      sma200Ref.current = null;
      candleRef.current = null;
      if (chartRef.current) {
        try { chartRef.current.remove(); } catch { /* ignore */ }
        chartRef.current = null;
      }
    };
  }, [priceBars]); // range / show* changes handled by dedicated effects below

  // ── Pan to selected range without rebuilding — and again whenever its Stock page
  //    tab opens, because a closed tab can lose it (lib/chartSync.ts, onStockTabShown) ──
  useEffect(() => {
    const apply = () => {
      if (!chartRef.current || priceBars.length === 0) return;
      const lastBar = priceBars[priceBars.length - 1]!;
      const fromStr = rangeStartDate(range);
      if (fromStr) {
        chartRef.current.timeScale().setVisibleRange({ from: fromStr as Time, to: lastBar.date as Time });
      } else {
        chartRef.current.timeScale().fitContent();
      }
    };
    applyRangeRef.current = apply;
    apply();
    return onStockTabShown(apply);
  }, [range, priceBars]);

  // ── Toggle MA visibility without rebuilding ──
  useEffect(() => {
    sma50Ref.current?.applyOptions({ visible: show50 });
  }, [show50]);

  useEffect(() => {
    sma200Ref.current?.applyOptions({ visible: show200 });
  }, [show200]);

  // No price history at all → show one honest message rather than an empty chart
  // frame with dead range/MA controls. (Doesn't occur in the real universe — min
  // history is ~488 bars — but keeps a freshly-listed ticker graceful.)
  if (priceBars.length === 0) {
    return (
      <section className="card card--stack-snug">
        <div className="card-header">
          <h3 className="card-title">
            Price Chart — {tickerToUrlParts(ticker).symbol}
            <InfoTip title="Price Chart">
              Daily price drawn as candlesticks: each candle shows the open, high,
              low and close for a day. Green = the price rose that day, red = it fell.
              Toggle the 50- and 200-day average lines to see the trend.
            </InfoTip>
          </h3>
        </div>
        <div className="card-body card-body--chart">
          <div style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', padding: '40px 0' }}>
            No price history available for this stock yet.
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="card card--stack-snug">
      <div className="card-header">
        <h3 className="card-title">
          Price Chart — {tickerToUrlParts(ticker).symbol}
          <InfoTip title="Price Chart">
            Daily price drawn as candlesticks: each candle shows the open, high,
            low and close for a day. Green = the price rose that day, red = it fell.
            Toggle the 50- and 200-day average lines to see the trend.
          </InfoTip>
        </h3>
        <div className="chart-controls">
          <button
            className={`ma-pill ma-pill--50${show50 ? ' active' : ''}`}
            onClick={() => setShow50((v) => !v)}
            title="Toggle 50-day moving average"
            aria-pressed={show50}
          >
            <svg width="12" height="4" viewBox="0 0 12 4" aria-hidden="true">
              <line x1="0" y1="2" x2="12" y2="2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            50D
          </button>
          <button
            className={`ma-pill ma-pill--200${show200 ? ' active' : ''}`}
            onClick={() => setShow200((v) => !v)}
            title="Toggle 200-day moving average"
            aria-pressed={show200}
          >
            <svg width="12" height="4" viewBox="0 0 12 4" aria-hidden="true">
              <line x1="0" y1="2" x2="12" y2="2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            200D
          </button>
          <span className="chart-divider" aria-hidden="true" />
          <span role="group" aria-label="Price chart date range" className="contents">
            <button type="button" className={`range-btn${range === '1y' ? ' active' : ''}`} aria-pressed={range === '1y'} data-range="1y" onClick={() => setRange('1y')}>1Y</button>
            <button type="button" className={`range-btn${range === '3y' ? ' active' : ''}`} aria-pressed={range === '3y'} data-range="3y" onClick={() => setRange('3y')}>3Y</button>
            <button type="button" className={`range-btn${range === 'max' ? ' active' : ''}`} aria-pressed={range === 'max'} data-range="max" onClick={() => setRange('max')}>Max</button>
          </span>
        </div>
      </div>
      <div className="card-body card-body--chart">
        {/* Technical Levels sit ABOVE the chart (owner, 12 Dec), so the price chart
            meets the Drawdown/Profit chart directly below it and a reader can compare
            the two curves date for date. */}
        {figures}
        <div className="chart-canvas-wrap chart-h-lg">
          <div ref={containerRef} data-price-chart style={{ width: '100%', height: '100%' }} />
        </div>
      </div>
    </section>
  );
}

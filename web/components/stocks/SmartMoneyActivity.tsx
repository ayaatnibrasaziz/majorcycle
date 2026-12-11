'use client';

import { FoldList } from '@/components/stocks/Fold';
import { BRAND, CANDLE, CHART_CHROME, CHART_INK } from '@/lib/chartTheme';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { InfoTip } from '@/components/ui/InfoTip';
import {
  ColorType,
  CrosshairMode,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type SeriesMarker,
  type Time,
} from 'lightweight-charts';
import { onStockTabShown } from '@/lib/chartSync';
import { edgeSafeTickFormatter } from '@/lib/chartTicks';

import { CHART_RIGHT_AXIS_WIDTH, fmtCompact, fmtPrice } from '@/lib/format';
import { analystTally, consensusFromTally, gradeGroup, type AnalystTally } from '@/lib/analystConsensus';
import { insiderPositionLabel, insiderSentiment, insiderTotals, isIssuer } from '@/lib/insiderSentiment';
import type { AnalystUpgrade, Currency, InsiderTransaction, PriceBar } from '@/lib/types';
import { ANALYST, INK } from '@/lib/ink';

type Range = '1y' | '3y' | 'all';
/* "Max", not "All" — the same word the Price Chart and Relative Performance use for
   the same idea. Three range selectors on one page said it two ways (audit 5A-105,
   owner: "make it Max please to keep it consistent"). The internal key stays `all`
   because it names a filter over events rather than a chart's time domain. */
const RANGE_LABELS: Record<Range, string> = { '1y': '1Y', '3y': '3Y', 'all': 'Max' };

interface Props {
  insiderTransactions?: InsiderTransaction[];
  analystUpgradesDowngrades?: AnalystUpgrade[];
  priceBars?: PriceBar[];
  /**
   * The stock's own trading currency. REQUIRED, not optional with a `'USD'`
   * default: a default would let a caller forget it and silently reproduce the
   * exact defect this prop was added to fix (audit F-029), and the TypeScript
   * error is the only thing that makes the omission visible.
   */
  currency: Currency;
}

/* ── Helpers ─────────────────────────────────────────────────── */

const INSIDER_STYLE: Record<InsiderTransaction['type'], { pill: string; label: string; dot: string }> = {
  Purchase: { pill: 'is-buy',       label: 'Buy',   dot: CANDLE.up },
  Sale:     { pill: 'is-sell',      label: 'Sell',  dot: INK.down },
  Award:    { pill: 'is-reiterate', label: 'Award', dot: BRAND.bright },
  Gift:     { pill: 'is-reiterate', label: 'Gift',  dot: BRAND.mid },
  Other:    { pill: 'is-reiterate', label: 'Other', dot: CHART_INK },
};

function classifyAction(action: string): { pill: string; label: string } {
  const a = action.toLowerCase();
  if (a === 'up'   || a === 'upgrade')   return { pill: 'is-upgrade',   label: 'Upgrade'   };
  if (a === 'down' || a === 'downgrade') return { pill: 'is-downgrade', label: 'Downgrade' };
  if (a === 'init' || a === 'initiate')  return { pill: 'is-initiate',  label: 'Initiate'  };
  return                                        { pill: 'is-reiterate', label: 'Reiterate' };
}

/* ⚠️ Used FOUR ways: a chart marker, a small square glyph, the `--dot` on a
   timeline entry, and the grade name itself as TEXT — where "Hold" in #D4A017
   measured 2.38:1. One function, so it returns ink and the markers darken with
   the words rather than drifting apart from them. */
function gradeColor(grade: string | undefined): string {
  const g = gradeGroup(grade);
  if (g === 'buy')  return ANALYST.positive;
  if (g === 'sell') return ANALYST.negative;
  if (g === 'hold') return ANALYST.neutral;
  return INK.brand;
}

// The chip: the plurality of each firm's most recent rating (lib/analystConsensus.ts).
function analystConsensus(tally: AnalystTally | null): { label: string; color: string; bg: string } | null {
  if (!tally) return null;
  /* ⚠️ ANALYST.*, not INK.* — audit 2026-09-10. This chip SUMMARISES the rating
     pills listed under it, and it was painted from a different palette than they
     were: the pills use the third-party colours (so a Wall Street *Sell* cannot
     wear our Bearish red, 5A-045) while the chip that adds them up used the
     direction palette. Worse, NEUTRAL drew GREY TEXT ON A GOLD TINT — the tint
     was the pre-August gold and the ink had moved to grey underneath it, so the
     one chip summarising every analyst on the stock was the only element on the
     page whose foreground and background came from different palettes and
     different years. Every tint below is now its own colour at the same alpha the
     matching `.smart-pill` uses. */
  /* ⚠️ The washes were hand-typed `rgba()` derived from the hexes beside them, so
     lightening the palette on 2026-09-10 would have moved the text and left all
     three backgrounds on the old colour. They read the tokens now — the same ones
     the `.smart-pill` rules use, so a chip and the chip summarising it cannot part
     company again (11c-viii). */
  const label = consensusFromTally(tally);
  if (label === 'BULLISH') return { label, color: ANALYST.positive, bg: 'var(--analyst-positive-tint)' };
  if (label === 'BEARISH') return { label, color: ANALYST.negative, bg: 'var(--analyst-negative-tint)' };
  return                          { label, color: ANALYST.neutral,  bg: 'var(--analyst-neutral-tint)' };
}

function fmtMonthYear(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

function fmtDate(iso: string): string {
  if (!iso) return '—';
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: '2-digit' });
}

/**
 * The dollar value of an insider trade, in the stock's OWN currency.
 *
 * ⚠️ This used to hard-code `$` and take no currency argument at all — it could
 * not have printed the right symbol (audit F-029). So every Australian and
 * Canadian stock showed something like "64 shares · $1K" three screens below a
 * price of "A$67.67", breaking CLAUDE.md #13, and a bare `$` reads as US dollars
 * by convention — wrong on every one of those pages.
 *
 * ⚠️ **The third time this exact defect has been found in this codebase.**
 * `fmtPerShare` in lib/format.ts says in its own docstring that it exists "mainly
 * to fix the hardcoded '$' in EarningsHistory/DividendHistory so AUD/CAD render
 * A$/CA$". The fix was applied to those two components and not to this one — one
 * rule, one place, and this was the place that never received it (11c-iv). Hence
 * `fmtCompact` is CALLED here rather than a fourth private formatter written: the
 * copy is deleted, not corrected (11c-viii).
 *
 * ⚠️ Is the value really in the stock's own currency? Measured, not assumed,
 * because an earlier reading of one stock (BHP.AX, which has a US ADR and whose
 * insider data comes from the US filing) suggested it might not be. Across **4,539
 * AU and CA transactions**, the implied per-share price falls inside the stock's
 * own 52-week range for **94.7% of AU** and **97.0% of CA**. The local currency is
 * right for the overwhelming majority; a bare `$` was right for none of them.
 */
function fmtValue(v: number | null, currency: Currency, text?: string | null): string {
  if (!v) return '';
  // ⚠️ A share GRANT priced "0.00 - 40.74 per share" has no trade price: the provider
  // values it at the midpoint of that range, so it reads as shares bought at half the
  // market price (beta review B-33, BHP.AX — 154 such grants across the universe,
  // 2026-10-03). The share count is real; the dollar figure is the provider's guess,
  // so it is left out rather than corrected (CLAUDE.md 11as: never hand-patch a figure).
  if (text && ZERO_RANGE_GRANT.test(text)) return '';
  return ` · ${fmtCompact(v, currency)}`;
}

const ZERO_RANGE_GRANT = /at price 0\.00 - /;

function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] ?? c));
}

/* ── Chart data builder (memoised) ───────────────────────────── */

type Kind = 'buy' | 'sell' | 'other' | 'analyst';
type KindMarker = SeriesMarker<Time> & { kind: Kind };

interface DayEvents { insiders: InsiderTransaction[]; analysts: AnalystUpgrade[] }

interface ChartModel {
  priceData: { time: Time; value: number }[];
  priceByTime: Map<string, number>;
  eventsByTime: Map<string, DayEvents>;
  markersAll: KindMarker[];
  lastTime: string | null;
}

function buildModel(priceBars: PriceBar[], txs: InsiderTransaction[], upgrades: AnalystUpgrade[]): ChartModel {
  const empty: ChartModel = { priceData: [], priceByTime: new Map(), eventsByTime: new Map(), markersAll: [], lastTime: null };
  if (!priceBars.length) return empty;

  // Deduplicate + sort price bars by date (ascending) — LWC requires this.
  const byDate = new Map<string, number>();
  for (const b of priceBars) {
    const d = b.date;
    const c = Number(b.close);
    if (d && !isNaN(c)) byDate.set(d, c);
  }
  const dates = [...byDate.keys()].sort();
  if (!dates.length) return empty;

  const priceData = dates.map((d) => ({ time: d as Time, value: byDate.get(d)! }));
  const priceByTime = new Map(dates.map((d) => [d, byDate.get(d)!]));
  const lastTime = dates[dates.length - 1]!;

  // Snap an event date to the nearest trading day in `dates` so its marker sits
  // on the price line (events can fall on weekends/holidays).
  const dateMs = dates.map((d) => new Date(d + 'T00:00:00').getTime());
  function snap(dateStr: string): string | null {
    const t = new Date((dateStr.includes('T') ? dateStr.slice(0, 10) : dateStr) + 'T00:00:00').getTime();
    if (isNaN(t)) return null;
    if (t <= dateMs[0]!) return dates[0]!;
    if (t >= dateMs[dateMs.length - 1]!) return lastTime;
    // binary search nearest
    let lo = 0, hi = dateMs.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (dateMs[mid]! < t) lo = mid; else hi = mid;
    }
    return (t - dateMs[lo]!) <= (dateMs[hi]! - t) ? dates[lo]! : dates[hi]!;
  }

  const eventsByTime = new Map<string, DayEvents>();
  const bucket = (key: string): DayEvents => {
    let e = eventsByTime.get(key);
    if (!e) { e = { insiders: [], analysts: [] }; eventsByTime.set(key, e); }
    return e;
  };

  const markersAll: KindMarker[] = [];

  for (const t of txs) {
    const key = snap(t.date);
    if (!key) continue;
    bucket(key).insiders.push(t);
    // A company's own buyback is not an insider buying: drawn as a neutral dot.
    if (t.type === 'Purchase' && !isIssuer(t)) {
      markersAll.push({ kind: 'buy', time: key as Time, position: 'belowBar', color: CANDLE.up, shape: 'arrowUp', size: 1 });
    } else if (t.type === 'Sale' && !isIssuer(t)) {
      markersAll.push({ kind: 'sell', time: key as Time, position: 'aboveBar', color: INK.down, shape: 'arrowDown', size: 1 });
    } else {
      const dot = isIssuer(t) ? INSIDER_STYLE.Other.dot : INSIDER_STYLE[t.type].dot;
      markersAll.push({ kind: 'other', time: key as Time, position: 'inBar', color: dot, shape: 'circle', size: 1 });
    }
  }
  for (const a of upgrades) {
    const key = snap(a.date);
    if (!key) continue;
    bucket(key).analysts.push(a);
    markersAll.push({ kind: 'analyst', time: key as Time, position: 'aboveBar', color: gradeColor(a.to_grade), shape: 'square', size: 1 });
  }

  // LWC requires markers sorted by time ascending (date strings sort chronologically).
  markersAll.sort((m1, m2) => String(m1.time).localeCompare(String(m2.time)));

  // ⚠️ ONE marker per kind per day (beta review B-19). The chart stacks every marker on
  // a bar, so a day with six analyst notes drew a column of six squares that ran off
  // the top of the chart on a phone. The day's panel still lists every event; a day
  // whose analyst notes landed in different groups is drawn in the neutral ink rather
  // than in whichever colour happened to come first.
  const perDay = new Map<string, KindMarker>();
  for (const m of markersAll) {
    const k = `${String(m.time)}|${m.kind}`;
    const seen = perDay.get(k);
    if (!seen) perDay.set(k, { ...m });
    else if (seen.color !== m.color) seen.color = CHART_INK;
  }
  const markers = [...perDay.values()];

  return { priceData, priceByTime, eventsByTime, markersAll: markers, lastTime };
}

/* ── Lightweight-Charts chart (native pan/zoom + combined tooltip) ── */

interface Visibility { buy: boolean; sell: boolean; other: boolean; analyst: boolean }

function visibleMarkers(all: KindMarker[], v: Visibility): SeriesMarker<Time>[] {
  return all.filter((m) =>
    m.kind === 'buy' ? v.buy : m.kind === 'sell' ? v.sell : m.kind === 'other' ? v.other : v.analyst,
  );
}

// Max events shown in the hover preview before a "+N more — click to see all" line.
const HOVER_PREVIEW_CAP = 4;

// Pinned day panel: a click/tap opens a scrollable list of every event that day.
interface DayPanelState {
  date: string;
  price: number;
  insiders: InsiderTransaction[];
  analysts: AnalystUpgrade[];
  x: number; // viewport anchor (the click point)
  y: number;
}

function fmtDateLong(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

// Clamp a fixed-position popover so it stays fully inside the viewport.
function clampPanelPos(x: number, y: number): { left: number; top: number } {
  if (typeof window === 'undefined') return { left: x, top: y };
  const PW = 300;
  const PH = Math.min(window.innerHeight * 0.5, 380);
  let left = x + 14;
  if (left + PW > window.innerWidth - 8) left = x - PW - 14;
  if (left < 8) left = 8;
  let top = y + 14;
  if (top + PH > window.innerHeight - 8) top = Math.max(8, window.innerHeight - PH - 8);
  return { left, top };
}

function SmartMoneyChart({ priceBars, txs, upgrades, range, visible, currency }: {
  priceBars: PriceBar[]; txs: InsiderTransaction[]; upgrades: AnalystUpgrade[]; range: Range; visible: Visibility;
  currency: Currency;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const tipRef       = useRef<HTMLDivElement>(null);
  const chartRef     = useRef<IChartApi | null>(null);
  const areaRef      = useRef<ISeriesApi<'Area'> | null>(null);
  const panelRef     = useRef<HTMLDivElement>(null);
  const applyRangeRef = useRef<(() => void) | null>(null);

  // Pinned, scrollable "everything on this day" panel — opened by a click/tap.
  const [dayPanel, setDayPanel] = useState<DayPanelState | null>(null);

  const model = useMemo(() => buildModel(priceBars, txs, upgrades), [priceBars, txs, upgrades]);

  // Keep latest visibility readable inside the once-built crosshair handler.
  const visibleRef = useRef(visible);
  useEffect(() => { visibleRef.current = visible; }, [visible]);

  // ── Apply a preset range to the visible window (no rebuild) ──
  const applyRange = useCallback((r: Range) => {
    const chart = chartRef.current;
    if (!chart || !model.lastTime) return;
    if (r === 'all') { chart.timeScale().fitContent(); return; }
    const last = new Date(model.lastTime + 'T00:00:00');
    const from = new Date(last);
    from.setFullYear(from.getFullYear() - (r === '1y' ? 1 : 3));
    try {
      chart.timeScale().setVisibleRange({ from: from.toISOString().slice(0, 10) as Time, to: model.lastTime as Time });
    } catch { chart.timeScale().fitContent(); }
  }, [model]);

  // ── Build the chart once per data model ──
  useEffect(() => {
    const el = containerRef.current;
    if (!el || model.priceData.length === 0) return;

    const chart = createChart(el, {
      width: el.clientWidth,
      height: el.clientHeight || 220,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: CHART_INK,
        fontFamily: "'JetBrains Mono', monospace",
      },
      grid: { vertLines: { color: CHART_CHROME.grid }, horzLines: { color: CHART_CHROME.grid } },
      crosshair: {
        mode: CrosshairMode.Magnet,
        vertLine: { color: CHART_CHROME.crosshair, width: 1, style: 2, labelBackgroundColor: CHART_CHROME.crosshairLabel },
        horzLine: { color: CHART_CHROME.crosshair, width: 1, style: 2, labelBackgroundColor: CHART_CHROME.crosshairLabel },
      },
      rightPriceScale: {
        borderColor: CHART_CHROME.axis,
        textColor: CHART_INK,
        minimumWidth: CHART_RIGHT_AXIS_WIDTH,
        // Headroom for the markers drawn above the price line.
        scaleMargins: { top: 0.18, bottom: 0.1 },
      },
      timeScale: {
        borderColor: CHART_CHROME.axis, timeVisible: false, secondsVisible: false, fixLeftEdge: true, fixRightEdge: true,
        // No date label half-cut by the price scale at the right edge (lib/chartTicks.ts).
        tickMarkFormatter: edgeSafeTickFormatter(() => chartRef.current),
      },
      handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
      handleScale: { mouseWheel: true, pinch: true, axisPressedMouseMove: false },
    });
    chartRef.current = chart;

    const area = chart.addAreaSeries({
      lineColor: BRAND.mid, lineWidth: 2,
      topColor: 'rgba(30,92,179,0.10)', bottomColor: 'rgba(30,92,179,0.0)',
      priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: true,
      priceFormat: { type: 'price', precision: 2, minMove: 0.01 },
    });
    area.setData(model.priceData);
    area.setMarkers(visibleMarkers(model.markersAll, visibleRef.current));
    areaRef.current = area;

    // Hover-preview node: created imperatively and appended to <body> so it is
    // never clipped by the chart's overflow AND never part of the SSR/React tree
    // (rendering it via a `typeof document` portal caused a hydration mismatch).
    const tipEl = document.createElement('div');
    tipEl.className = 'smart-chart-tip';
    tipEl.style.display = 'none';
    document.body.appendChild(tipEl);
    tipRef.current = tipEl;

    // Initial visible range is applied by the dedicated range effect below.

    // Collect the visible insider + analyst events on a given day key.
    const eventsOn = (key: string) => {
      const v = visibleRef.current;
      const ev = model.eventsByTime.get(key);
      const insiders = ev ? ev.insiders.filter((t) =>
        t.type === 'Purchase' ? v.buy : t.type === 'Sale' ? v.sell : v.other) : [];
      const analysts = ev && v.analyst ? ev.analysts : [];
      return { insiders, analysts };
    };

    // ── Hover preview: up to HOVER_PREVIEW_CAP events on the hovered day + price.
    // Portalled to <body> (position:fixed) so it is never clipped by the chart edge;
    // a "+N more — click to see all" line points to the full pinned panel.
    chart.subscribeCrosshairMove((param) => {
      const tip = tipRef.current;
      if (!tip) return;
      const w = el.clientWidth, h = el.clientHeight;
      if (!param.time || !param.point || param.point.x < 0 || param.point.y < 0 || param.point.x > w || param.point.y > h) {
        tip.style.display = 'none';
        return;
      }
      const key = String(param.time);
      const price = model.priceByTime.get(key);
      if (price == null) { tip.style.display = 'none'; return; }

      const { insiders, analysts } = eventsOn(key);
      const rows: string[] = [];
      for (const t of insiders) {
        const s = INSIDER_STYLE[t.type];
        const glyph = t.type === 'Purchase' ? '▲' : t.type === 'Sale' ? '▼' : '●';
        rows.push(`<div class="smart-tip-row"><span style="color:${s.dot}">${glyph}</span> `
          + `<b>${s.label}</b> · ${escapeHtml(t.insider)}`
          + `<span class="smart-tip-meta">${(t.shares ?? 0).toLocaleString()} sh${fmtValue(t.value, currency, t.text)}</span></div>`);
      }
      for (const a of analysts) {
        const cls = classifyAction(a.action);
        const gc = gradeColor(a.to_grade);
        const change = a.from_grade && a.from_grade !== a.to_grade
          ? `${escapeHtml(a.from_grade)} → <span style="color:${gc}">${escapeHtml(a.to_grade)}</span>`
          : `<span style="color:${gc}">${escapeHtml(a.to_grade)}</span>`;
        rows.push(`<div class="smart-tip-row"><span style="color:${gc}">■</span> `
          + `<b>${cls.label}</b> · ${escapeHtml(a.firm)}`
          + `<span class="smart-tip-meta">${change}</span></div>`);
      }

      let html = `<div class="smart-tip-date">${fmtDate(key)}</div>`
        + `<div class="smart-tip-price">${escapeHtml(fmtPrice(price, currency))}</div>`
        + rows.slice(0, HOVER_PREVIEW_CAP).join('');
      if (rows.length > HOVER_PREVIEW_CAP) {
        html += `<div class="smart-tip-more">+${rows.length - HOVER_PREVIEW_CAP} more — click to see all</div>`;
      }

      tip.innerHTML = html;
      tip.style.display = 'block';
      // Position near the cursor in VIEWPORT coords (the tip is position:fixed on <body>),
      // flipping/clamping to stay on-screen.
      const rect = el.getBoundingClientRect();
      const vx = rect.left + param.point.x, vy = rect.top + param.point.y;
      const tw = tip.offsetWidth, th = tip.offsetHeight;
      let left = vx + 14;
      if (left + tw > window.innerWidth - 8) left = vx - tw - 14;
      if (left < 8) left = 8;
      let top = vy + 14;
      if (top + th > window.innerHeight - 8) top = Math.max(8, window.innerHeight - th - 8);
      tip.style.left = `${left}px`;
      tip.style.top = `${top}px`;
    });

    // ── Click/tap a day → open the pinned, scrollable day panel (all events).
    chart.subscribeClick((param) => {
      if (!param.time || !param.point) { setDayPanel(null); return; }
      const key = String(param.time);
      const price = model.priceByTime.get(key);
      const { insiders, analysts } = eventsOn(key);
      if (price == null || (insiders.length === 0 && analysts.length === 0)) { setDayPanel(null); return; }
      const rect = el.getBoundingClientRect();
      setDayPanel({ date: key, price, insiders, analysts, x: rect.left + param.point.x, y: rect.top + param.point.y });
    });

    // A width change keeps the chosen range (see PriceChart).
    let lastW = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (!chartRef.current) return;
      chartRef.current.applyOptions({ width: el.clientWidth, height: el.clientHeight || 220 });
      // A frame later: the chart takes its new width on the next paint (see DrawdownOverlay).
      if (el.clientWidth !== lastW) { lastW = el.clientWidth; requestAnimationFrame(() => applyRangeRef.current?.()); }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      try { tipEl.remove(); } catch { /* ignore */ }
      tipRef.current = null;
      areaRef.current = null;
      if (chartRef.current) {
        try { chartRef.current.remove(); } catch { /* ignore */ }
        chartRef.current = null;
      }
    };
    // `currency` is read inside the crosshair tooltip. It never changes for a
    // mounted page — a stock has one trading currency — but it is listed rather
    // than suppressed, because an exhaustive-deps warning left in place is how the
    // next genuinely stale closure gets waved through (non-negotiable #18).
  }, [model, currency]);

  // ── React to preset-range changes without rebuilding ──
  // …and again when its Stock page tab opens: a closed tab can lose the range
  // (lib/chartSync.ts, onStockTabShown).
  useEffect(() => {
    const apply = () => applyRange(range);
    applyRangeRef.current = apply;
    apply();
    return onStockTabShown(apply);
  }, [range, applyRange]);

  // ── React to series-visibility toggles without rebuilding ──
  useEffect(() => {
    areaRef.current?.setMarkers(visibleMarkers(model.markersAll, visible));
  }, [visible, model]);

  // ── Close the pinned day panel on Escape / outside-click / page scroll / resize.
  // (Clicks on the chart are handled by subscribeClick, so they switch the day
  // rather than close; the panel's own internal scroll does not bubble to window.)
  useEffect(() => {
    if (!dayPanel) return;
    // Move focus into the pinned day dialog so it's keyboard-operable (Tab through
    // it, Esc / close button to dismiss). rAF: wait for the portal to mount.
    requestAnimationFrame(() => {
      panelRef.current?.querySelector<HTMLButtonElement>('.smart-day-panel-close')?.focus();
    });
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDayPanel(null); };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (panelRef.current?.contains(t) || containerRef.current?.contains(t)) return;
      setDayPanel(null);
    };
    const onScrollResize = () => setDayPanel(null);
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('scroll', onScrollResize);
    window.addEventListener('resize', onScrollResize);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('scroll', onScrollResize);
      window.removeEventListener('resize', onScrollResize);
    };
  }, [dayPanel]);

  if (model.priceData.length === 0) {
    return (
      <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
        No price data available.
      </div>
    );
  }

  const panelPos = dayPanel ? clampPanelPos(dayPanel.x, dayPanel.y) : null;
  const panelTotal = dayPanel ? dayPanel.insiders.length + dayPanel.analysts.length : 0;
  const isClient = typeof document !== 'undefined';

  return (
    <>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />

      {/* Hover preview is created imperatively on <body> in the chart effect (no SSR tree → no hydration mismatch). */}

      {/* Pinned, scrollable "everything on this day" panel. */}
      {isClient && dayPanel && panelPos && createPortal(
        <div
          ref={panelRef}
          className="smart-day-panel"
          role="dialog"
          aria-label={`Events on ${fmtDateLong(dayPanel.date)}`}
          style={{ left: panelPos.left, top: panelPos.top }}
        >
          <div className="smart-day-panel-head">
            <div>
              <div className="smart-day-panel-date">{fmtDateLong(dayPanel.date)}</div>
              <div className="smart-day-panel-price">${dayPanel.price.toFixed(2)}</div>
              <div className="smart-day-panel-count">{panelTotal} event{panelTotal === 1 ? '' : 's'} this day</div>
            </div>
            <button type="button" className="smart-day-panel-close" aria-label="Close" onClick={() => setDayPanel(null)}>×</button>
          </div>
          <div className="smart-day-panel-body">
            {dayPanel.insiders.map((t, i) => {
              const s = INSIDER_STYLE[t.type];
              const glyph = t.type === 'Purchase' ? '▲' : t.type === 'Sale' ? '▼' : '●';
              return (
                <div className="smart-day-panel-row" key={`i${i}`}>
                  <span className="smart-day-panel-glyph" style={{ color: s.dot }}>{glyph}</span>
                  <div>
                    <div><span className="smart-day-panel-label">{s.label}</span> · <span className="smart-day-panel-name">{t.insider}</span></div>
                    <div className="smart-day-panel-meta">{insiderPositionLabel(t)} · {(t.shares ?? 0).toLocaleString()} sh{fmtValue(t.value, currency, t.text)}</div>
                  </div>
                </div>
              );
            })}
            {dayPanel.analysts.map((a, i) => {
              const cls = classifyAction(a.action);
              const gc = gradeColor(a.to_grade);
              const changed = a.from_grade && a.from_grade !== a.to_grade;
              return (
                <div className="smart-day-panel-row" key={`a${i}`}>
                  <span className="smart-day-panel-glyph" style={{ color: gc }}>■</span>
                  <div>
                    <div><span className="smart-day-panel-label">{cls.label}</span> · <span className="smart-day-panel-name">{a.firm}</span></div>
                    <div className="smart-day-panel-meta">
                      {changed
                        ? <>{a.from_grade} → <span style={{ color: gc }}>{a.to_grade}</span></>
                        : <span style={{ color: gc }}>{a.to_grade}</span>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

/* ── Bottom legend (clickable, toggles event series) ─────────── */

function LegendChip({ active, onClick, children, icon }: { active: boolean; onClick: () => void; children: React.ReactNode; icon: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6,
        border: 'none', background: 'transparent', cursor: 'pointer',
        padding: '4px 8px', fontFamily: 'Sora, sans-serif', fontSize: 10,
        color: 'var(--text-secondary)', letterSpacing: 0.2,
        opacity: active ? 1 : 0.4,
        textDecoration: active ? 'none' : 'line-through',
      }}
    >
      {icon}
      {children}
    </button>
  );
}

function ChartLegend({ visible, toggle }: { visible: Visibility; toggle: (k: keyof Visibility) => void }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', gap: 10, padding: '6px 0 2px', flexWrap: 'wrap' }}>
      <LegendChip active={visible.buy} onClick={() => toggle('buy')} icon={
        <span style={{ color: CANDLE.up, fontSize: 11 }}>▲</span>
      }>Insider Buy</LegendChip>
      <LegendChip active={visible.sell} onClick={() => toggle('sell')} icon={
        <span style={{ color: INK.down, fontSize: 11 }}>▼</span>
      }>Insider Sell</LegendChip>
      <LegendChip active={visible.other} onClick={() => toggle('other')} icon={
        <span style={{ display: 'inline-flex', gap: 2 }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: BRAND.bright }} />
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: CHART_INK }} />
        </span>
      }>Award / Other</LegendChip>
      {/* ⚠️ THESE THREE SWATCHES ARE DERIVED, NOT LISTED. They were hard-typed
          as #228B22 / #D4A017 / #B22222 — the pre-2026-08 direction palette — and
          on 2026-09-02 the analyst events themselves moved to `ANALYST.*` so a
          third party's *Sell* would stop wearing our Bearish colour (5A-045).
          The markers moved; this legend did not, so for a day it showed three
          colours no marker on the chart used any more. Nothing errored and the
          legend looked completely normal, which is why it took a literal sweep to
          find (CLAUDE.md 11c-iv — the consumer that never received the rule).
          Asking `gradeColor` the same question the markers ask is what makes a
          repeat impossible rather than merely unlikely. */}
      <LegendChip active={visible.analyst} onClick={() => toggle('analyst')} icon={
        <span style={{ display: 'inline-flex', gap: 2 }}>
          {['Buy', 'Hold', 'Sell'].map((g) => (
            <span key={g} style={{ width: 7, height: 7, background: gradeColor(g) }} />
          ))}
        </span>
      }>Analyst Event</LegendChip>
    </div>
  );
}

/* ── Main component ──────────────────────────────────────────── */

export function SmartMoneyActivity({ insiderTransactions, analystUpgradesDowngrades, priceBars, currency }: Props) {
  const [range, setRange] = useState<Range>('1y');
  const [visible, setVisible] = useState<Visibility>({ buy: true, sell: true, other: true, analyst: true });
  const toggleSeries = (k: keyof Visibility) => setVisible(v => ({ ...v, [k]: !v[k] }));

  const txs      = insiderTransactions       ?? [];
  const upgrades = analystUpgradesDowngrades ?? [];
  const bars     = priceBars                 ?? [];

  // The chart's value is its event markers; with no insider/analyst events at all
  // it would just duplicate the Cycle price chart. So when both are empty we still
  // render the section (two graceful empty-state columns) but skip the chart.
  const hasEvents = txs.length > 0 || upgrades.length > 0;
  const hasChart  = hasEvents && bars.length > 0;

  const sentiment  = txs.length      > 0 ? insiderSentiment(txs, INK)  : null;
  const totals     = sentiment ? insiderTotals(txs) : null;
  const tally      = upgrades.length  > 0 ? analystTally(upgrades)      : null;
  const consensus  = analystConsensus(tally);

  return (
    <div className="card card--stack-base">
      <div className="card-header">
        <h3 className="card-title">
          Smart Money Activity
          <InfoTip title="Smart Money Activity">
            Recent buying and selling by company insiders (executives and directors)
            and rating changes by Wall Street analysts, plotted against the price.
            Hover any point on the chart to see what happened that day. Drag to pan,
            scroll to zoom. Insider buying can signal confidence; selling has many
            causes. Information, not advice.
          </InfoTip>
        </h3>
        {hasChart && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {/* ⚠️ THE SECOND LEGEND ON THIS CHART, AND IT WAS THE ONE THAT LIED
                (audit 2026-09-10). All three words here — Upgrade, Downgrade,
                Reiterate — are analyst actions, and all three dots were drawn from
                the DIRECTION palette (`CANDLE.up` / `INK.down` / `BRAND.mid`)
                while every analyst mark on the chart, every pill in the table and
                the marker legend below are drawn from `ANALYST.*`. So the legend
                showed a green no analyst square uses, under labels that also said
                "Buy" and "Sell" — words the legend below already spends on
                INSIDER arrows in a different green again.
                This is the identical defect recorded on the marker legend below,
                on the other legend of the same chart, which is why that fix reads
                as complete and was not (CLAUDE.md 11c-iv). Colours now come from
                the analyst tokens the pills use, and the labels name only what
                these dots actually mark. */}
            <div className="smart-legend">
              <span className="smart-legend-chip" style={{ '--lg': ANALYST.positive } as React.CSSProperties}>
                <span className="smart-legend-chip-dot" />Upgrade
              </span>
              <span className="smart-legend-chip" style={{ '--lg': ANALYST.negative } as React.CSSProperties}>
                <span className="smart-legend-chip-dot" />Downgrade
              </span>
              <span className="smart-legend-chip" style={{ '--lg': 'var(--brand-deep)' } as React.CSSProperties}>
                <span className="smart-legend-chip-dot" />Reiterate
              </span>
            </div>
            <div style={{ display: 'flex', gap: 4 }} role="group" aria-label="Smart Money chart date range">
              {(['1y', '3y', 'all'] as Range[]).map(r => (
                <button
                  key={r}
                  type="button"
                  className={`range-btn${range === r ? ' active' : ''}`}
                  aria-pressed={range === r}
                  onClick={() => setRange(r)}
                >
                  {RANGE_LABELS[r]}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="card-body">
        {hasChart && (
          <div style={{ marginBottom: 16 }}>
            <div className="chart-canvas-wrap chart-h-md">
              <SmartMoneyChart priceBars={bars} txs={txs} upgrades={upgrades} range={range} visible={visible} currency={currency} />
            </div>
            <ChartLegend visible={visible} toggle={toggleSeries} />
          </div>
        )}

        <div className="smart-money-grid">
          {/* Left — Insider Transactions */}
          <div className="smart-col">
            <div className="smart-section-head">
              <div className="smart-section-title">Insider Transactions</div>
              {sentiment && (
                <span className="smart-section-tag" style={{ color: sentiment.color, background: sentiment.bg }}>
                  {sentiment.label}
                </span>
              )}
            </div>
            {totals && (
              <div className="smart-section-basis">
                {fmtMonthYear(totals.from)} – {fmtMonthYear(totals.to)}: bought{' '}
                {fmtCompact(totals.bought, currency)} · sold {fmtCompact(totals.sold, currency)}{' '}
                <InfoTip title="How the insider label is worked out">
                  Adds up the value of every Buy and Sell filing on record for this period, not
                  only the ten listed. NET BUYER when more was bought than sold, NET SELLER when
                  more was sold. Award, Gift and Other filings are listed but not counted.
                </InfoTip>
              </div>
            )}
            {txs.length === 0 ? (
              <div className="smart-empty">No transactions available.</div>
            ) : (
              <FoldList count={Math.min(txs.length, 10)}>
              <div className="smart-timeline" data-fold-list>
                {txs.slice(0, 10).map((tx, i) => {
                  const s = INSIDER_STYLE[tx.type];
                  return (
                    <div key={i} className="smart-event" style={{ '--dot': s.dot } as React.CSSProperties}>
                      <div>
                        <div className="smart-event-head">
                          <span className={`smart-pill ${s.pill}`}>{s.label}</span>
                          <span className="smart-event-name" title={tx.insider}>{tx.insider}</span>
                          <span className="smart-event-title">{insiderPositionLabel(tx)}</span>
                        </div>
                        <div className="smart-event-meta">
                          <span className="smart-event-meta-mono">{(tx.shares ?? 0).toLocaleString()}</span>
                          {' '}shares{fmtValue(tx.value, currency, tx.text)}
                        </div>
                      </div>
                      <div className="smart-event-date">{fmtDate(tx.date)}</div>
                    </div>
                  );
                })}
              </div>
              </FoldList>
            )}
          </div>

          {/* Right — Analyst Rating Changes */}
          <div className="smart-col">
            <div className="smart-section-head">
              <div className="smart-section-title">Analyst Rating Changes</div>
              {consensus && (
                <span className="smart-section-tag" style={{ color: consensus.color, background: consensus.bg }}>
                  {consensus.label}
                </span>
              )}
            </div>
            {tally && (
              <div className="smart-section-basis">
                {/* A no-break space inside each count, so a phone never strands "10" at the
                    end of one line and "Hold" at the start of the next. */}
                {fmtMonthYear(tally.from)} – {fmtMonthYear(tally.to)}: latest view of{' '}
                {tally.firms}{' '}{tally.firms === 1 ? 'firm' : 'firms'}: {tally.buy}{' '}Buy ·{' '}
                {tally.hold}{' '}Hold · {tally.sell}{' '}Sell{' '}
                <InfoTip title="How the ratings are grouped">
                  Each firm is counted once, by its most recent rating on record. Buy also covers
                  Outperform, Overweight and Strong Buy; Sell covers Underperform and Underweight;
                  Hold covers the rest, such as Neutral, Equal-Weight and Market Perform.
                </InfoTip>
              </div>
            )}
            {upgrades.length === 0 ? (
              <div className="smart-empty">No rating changes available.</div>
            ) : (
              <FoldList count={Math.min(upgrades.length, 10)}>
              <div className="smart-timeline" data-fold-list>
                {upgrades.slice(0, 10).map((ac, i) => {
                  const cls = classifyAction(ac.action);
                  const gc  = gradeColor(ac.to_grade);
                  const hasChange = ac.from_grade && ac.from_grade !== ac.to_grade;
                  return (
                    <div key={i} className="smart-event" style={{ '--dot': gc } as React.CSSProperties}>
                      <div>
                        <div className="smart-event-head">
                          <span className={`smart-pill ${cls.pill}`}>{cls.label}</span>
                          <span className="smart-event-name" title={ac.firm}>{ac.firm}</span>
                        </div>
                        <div className="smart-event-meta">
                          {hasChange
                            ? <>{ac.from_grade}{' → '}<span className="smart-event-meta-mono" style={{ color: gc }}>{ac.to_grade}</span></>
                            : <span className="smart-event-meta-mono" style={{ color: gc }}>{ac.to_grade}</span>
                          }
                        </div>
                      </div>
                      <div className="smart-event-date">{fmtDate(ac.date)}</div>
                    </div>
                  );
                })}
              </div>
              </FoldList>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

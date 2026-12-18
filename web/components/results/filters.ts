// Filtering + sorting logic for the Results screener. Pure functions over
// ResultRow[], shared by the toolbar, the advanced rule-builder, and the
// orchestrator so the table, Opportunity Map and export all see the same set.

import { OVERALL_LABELS } from '@/lib/ratings';
import type { Market, OverallLabel } from '@/lib/types';
import { FIELD_BY_KEY, FILTER_FIELDS, type Field, type ResultRow } from './columns';

export const POSITIVE_LABELS: OverallLabel[] = ['High Conviction', 'Constructive'];
export const NEGATIVE_LABELS: OverallLabel[] = ['Cautious', 'Bearish'];

export type AdvOp = 'gte' | 'lte' | 'between' | 'isany' | 'contains';

export interface AdvRule {
  id: number;
  field: string;
  type: 'numeric' | 'categorical' | 'text';
  op: AdvOp;
  value: string | string[];
}

export interface FilterState {
  query: string;
  /**
   * Rating tiers switched OFF. Empty = every tier shown.
   *
   * ⚠️ ONE list for the table and the Opportunity Map (owner, 2026-10-02: "both the
   * table and opportunity map is linked"). It was a single `tier` for the table's
   * dropdown plus a private set of hidden tiers inside the map, so hiding Bearish on
   * the map left Bearish rows in the table, and picking a tier in the table left the
   * map showing everything. A set, not one value, because the map's legend switches
   * tiers off one at a time; the dropdown's "just this tier" is the set of the other
   * four.
   */
  hiddenTiers: OverallLabel[];
  /** Empty = every market (owner, 2026-10-02: a Market filter on every screen size). */
  market: Market | '';
  minRating: number;
  /*
   * ⚠️ There was a `quick` filter here ("Constructive or better" / "Cautious or
   * Bearish") ALONGSIDE the tier list, so one question had two answers: the briefing's
   * pill could say "Constructive or better" while the tier chips said all five were on.
   * Since the simplify plan (Stage 3) both pills simply set the tier list, and the
   * applied-filter chip names the result (`tierSummary`).
   */
  rules: AdvRule[];
}

export const INITIAL_FILTER: FilterState = {
  query: '',
  hiddenTiers: [],
  market: '',
  minRating: 0,
  rules: [],
};

// ── Advanced rules (mirror the reference's rulePasses/advRulesPass) ───────────

function ruleValue(r: ResultRow, field: string): number | string | null {
  return FIELD_BY_KEY[field]?.get(r) ?? null;
}

function rulePasses(r: ResultRow, rule: AdvRule): boolean {
  const v = ruleValue(r, rule.field);
  if (rule.type === 'numeric') {
    const [a, b] = Array.isArray(rule.value) ? rule.value : ['', ''];
    // ⚠️ ORDER MATTERS. Decide "did the reader state a criterion?" BEFORE looking
    // at the row, or a rule whose box is still blank silently deletes every row
    // with no value for that field — which this did until 2026-09-04 (5A-107),
    // because the null check sat above these lines. Adding a rule creates it
    // blank and the field is then picked from a dropdown, so "rule exists, no
    // criterion" is a state every reader passes through; half the fields on offer
    // are nullable, and the first row to vanish is always the cycle-only stock
    // whose Financial Health we withheld. A filtered table looks like a filtered
    // table, so nothing but this ordering can tell the two apart.
    const stated = rule.op === 'between' ? a !== '' && b !== '' : rule.value !== '';
    if (!stated) return true; // no constraint — matches categorical/text below
    // A stated criterion DOES exclude rows with no value: "P/E ≥ 10" must drop a
    // stock that has no P/E. `screener-filters.spec.ts` guards both directions.
    if (v == null || typeof v !== 'number' || Number.isNaN(v)) return false;
    if (rule.op === 'gte') {
      const n = Number(rule.value);
      return !Number.isNaN(n) && v >= n;
    }
    if (rule.op === 'lte') {
      const n = Number(rule.value);
      return !Number.isNaN(n) && v <= n;
    }
    if (rule.op === 'between') {
      const lo = Number(a);
      const hi = Number(b);
      return v >= Math.min(lo, hi) && v <= Math.max(lo, hi);
    }
    return true;
  }
  if (rule.type === 'categorical') {
    const sel = Array.isArray(rule.value) ? rule.value : [];
    if (sel.length === 0) return true; // no selection = no constraint
    return v != null && sel.includes(String(v));
  }
  // text
  const needle = typeof rule.value === 'string' ? rule.value : '';
  if (!needle) return true;
  return String(v ?? '').toLowerCase().includes(needle.toLowerCase());
}

export function advRulesPass(r: ResultRow, rules: AdvRule[]): boolean {
  return rules.every((rule) => rulePasses(r, rule));
}

// ── Top-level filter + sort ──────────────────────────────────────────────────

export function applyFilters(rows: ResultRow[], f: FilterState): ResultRow[] {
  const q = f.query.trim().toLowerCase();
  return rows.filter((r) => {
    if (q && !r.ticker.toLowerCase().includes(q) && !(r.name ?? '').toLowerCase().includes(q)) {
      return false;
    }
    if (f.hiddenTiers.includes(r.overallLabel)) return false;
    if (f.market && r.market !== f.market) return false;
    if (r.overallRating < f.minRating) return false;
    if (!advRulesPass(r, f.rules)) return false;
    return true;
  });
}

/**
 * Show exactly these tiers (the briefing's two pills). Asked again while they are
 * already exactly what is showing, it shows every tier again — the pill is a toggle.
 */
export function showOnlyTiers(f: FilterState, labels: OverallLabel[]): FilterState {
  const shown = shownTiers(f);
  const same = shown.length === labels.length && labels.every((l) => shown.includes(l));
  if (same) return { ...f, hiddenTiers: [] };
  return { ...f, hiddenTiers: OVERALL_LABELS.filter((l) => !labels.includes(l)) };
}

/** True when exactly these tiers, and no others, are showing. */
export function showsExactly(f: FilterState, labels: OverallLabel[]): boolean {
  const shown = shownTiers(f);
  return shown.length === labels.length && labels.every((l) => shown.includes(l));
}

/**
 * What the tier list says, in the reader's words, for the applied-filter chip — or
 * null when every tier is showing. The two briefing pills read back as themselves.
 */
export function tierSummary(f: FilterState): string | null {
  const shown = shownTiers(f);
  if (shown.length === OVERALL_LABELS.length) return null;
  if (showsExactly(f, POSITIVE_LABELS)) return 'Constructive or better';
  if (showsExactly(f, NEGATIVE_LABELS)) return 'Cautious / Bearish';
  if (shown.length === 0) return 'No tiers';
  if (shown.length === 1) return shown[0]!;
  return `${shown.length} of ${OVERALL_LABELS.length} tiers`;
}

/**
 * Has the reader actually stated a criterion on this rule? A rule whose box is still
 * blank removes nothing (5A-107, `rulePasses`), so it must not count as a filter,
 * earn a chip, or light the badge either — the same question, asked once.
 */
export function ruleIsStated(rule: AdvRule): boolean {
  if (rule.type === 'numeric') {
    if (rule.op === 'between') {
      const [a, b] = Array.isArray(rule.value) ? rule.value : ['', ''];
      return a !== '' && b !== '';
    }
    return typeof rule.value === 'string' && rule.value !== '';
  }
  if (rule.type === 'categorical') return Array.isArray(rule.value) && rule.value.length > 0;
  return typeof rule.value === 'string' && rule.value !== '';
}

/** A stated rule in words, for its chip: "Health ≥ 80", "Sector: Energy, Utilities". */
export function ruleChipLabel(rule: AdvRule): string {
  const f = FIELD_BY_KEY[rule.field];
  const name = f?.label ?? rule.field;
  if (rule.type === 'numeric') {
    if (rule.op === 'between') {
      const [a, b] = Array.isArray(rule.value) ? rule.value : ['', ''];
      return `${name} ${a}–${b}`;
    }
    return `${name} ${rule.op === 'gte' ? '≥' : '≤'} ${rule.value as string}`;
  }
  if (rule.type === 'categorical') {
    const show = f?.display ?? ((v: string) => v);
    const vals = (rule.value as string[]).map(show);
    return `${name}: ${vals.length > 2 ? `${vals.slice(0, 2).join(', ')} +${vals.length - 2}` : vals.join(', ')}`;
  }
  return `${name} contains “${rule.value as string}”`;
}

/** How many filters are applied (the badge on the filter button). The search box is not one. */
export function activeFilterCount(f: FilterState): number {
  return (
    (f.hiddenTiers.length > 0 ? 1 : 0) +
    (f.market !== '' ? 1 : 0) +
    (f.minRating > 0 ? 1 : 0) +
    f.rules.filter(ruleIsStated).length
  );
}

/** The markets present in a run, in display order. */
export function runMarkets(rows: ResultRow[]): Market[] {
  const set = new Set(rows.map((r) => r.market));
  return (['us', 'au', 'ca'] as Market[]).filter((m) => set.has(m));
}

/** The tiers left showing, in tier order. */
export function shownTiers(f: FilterState): OverallLabel[] {
  return OVERALL_LABELS.filter((l) => !f.hiddenTiers.includes(l));
}

/** Switch one tier on or off (the map's legend). */
export function toggleTier(f: FilterState, label: OverallLabel): FilterState {
  const hidden = f.hiddenTiers.includes(label)
    ? f.hiddenTiers.filter((l) => l !== label)
    : [...f.hiddenTiers, label];
  return { ...f, hiddenTiers: hidden };
}

/**
 * Show only this tier (the dropdown, and a click on a row's tier badge). Asked again
 * while it is already the only tier showing, it shows every tier again.
 */
export function onlyTier(f: FilterState, label: OverallLabel | ''): FilterState {
  const alreadyOnly = label !== '' && shownTiers(f).length === 1 && shownTiers(f)[0] === label;
  if (label === '' || alreadyOnly) return { ...f, hiddenTiers: [] };
  return { ...f, hiddenTiers: OVERALL_LABELS.filter((l) => l !== label) };
}

export function sortRows(rows: ResultRow[], key: string, asc: boolean): ResultRow[] {
  const field = FIELD_BY_KEY[key];
  if (!field) return rows;
  const dir = asc ? 1 : -1;
  // De-rank FH-incomplete rows on the Overall sort (and the default): a stock whose
  // Financial Health is withheld gets a cycle-only renormalised Overall on the same
  // scale, so it must never out-rank a fully-scored name. Group fully-scored rows
  // above incomplete ones regardless of direction; sort by score within each group.
  // Other-column sorts honour the column order as asked (the badge still flags them).
  const segregateIncomplete = key === 'overall';
  return [...rows].sort((a, b) => {
    if (segregateIncomplete) {
      const ai = a.financialHealthScore == null ? 1 : 0;
      const bi = b.financialHealthScore == null ? 1 : 0;
      if (ai !== bi) return ai - bi;
    }
    const av = field.get(a);
    const bv = field.get(b);
    // Nulls always sort last regardless of direction.
    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
    return String(av).localeCompare(String(bv)) * dir;
  });
}

export function isFilterActive(f: FilterState): boolean {
  return (
    f.query.trim() !== '' ||
    f.hiddenTiers.length > 0 ||
    f.market !== '' ||
    f.minRating > 0 ||
    f.rules.some(ruleIsStated)
  );
}

// ── Advanced rule-builder helpers ────────────────────────────────────────────

export const ADV_FIELDS: Field[] = FILTER_FIELDS;

export function opsFor(type: AdvRule['type']): Array<[AdvOp, string]> {
  if (type === 'numeric') {
    return [
      ['gte', '≥'],
      ['lte', '≤'],
      ['between', 'between'],
    ];
  }
  if (type === 'categorical') return [['isany', 'is any of']];
  return [['contains', 'contains']];
}

/** Distinct, sorted values present in the data for a categorical field. */
export function distinctValues(rows: ResultRow[], field: string): string[] {
  const f = FIELD_BY_KEY[field];
  if (!f) return [];
  const set = new Set<string>();
  for (const r of rows) {
    const v = f.get(r);
    if (v != null && v !== '') set.add(String(v));
  }
  const order = f.order;
  if (!order) return [...set].sort();
  const rank = (v: string) => (order.indexOf(v) === -1 ? order.length : order.indexOf(v));
  return [...set].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

/** Categorical fields already claimed by another rule (one rule per such field). */
export function usedCategoricalFields(rules: AdvRule[], exceptId: number | null): string[] {
  return rules
    .filter((r) => r.type === 'categorical' && r.id !== exceptId)
    .map((r) => r.field);
}

export function firstAvailableField(rules: AdvRule[]): string {
  const used = usedCategoricalFields(rules, null);
  const found = ADV_FIELDS.find((f) => f.type !== 'categorical' || !used.includes(f.key));
  return (found ?? ADV_FIELDS[0]!).key;
}

let _ruleSeq = 0;
export function defaultRule(field: string): AdvRule {
  const f = FIELD_BY_KEY[field]!;
  const op = opsFor(f.type)[0]![0];
  const value: string | string[] =
    f.type === 'numeric' ? (op === 'between' ? ['', ''] : '') : f.type === 'categorical' ? [] : '';
  return { id: ++_ruleSeq, field, type: f.type, op, value };
}

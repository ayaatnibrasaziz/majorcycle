'use client';

import Link from 'next/link';

import { InfoTip } from '@/components/ui/InfoTip';
import type { RunMeta } from '@/lib/analysis';
import { PRESET_LABELS, PRESETS, type PresetKey } from '@/lib/presets';
import { tickerToPath, tickerToUrlParts } from '@/lib/ticker';
import { buildBriefing, type BriefingRow } from '@/lib/ratings';
import type { AnalyzeRequest } from '@/lib/types';

// The Analyst Briefing — a plain-English summary built entirely from the live,
// in-memory results (rating outputs; never read from the DB, CLAUDE.md #15). All
// language uses our compliant tiers — no "Buy Zone"/"Avoid" framing. The required
// "information only" disclaimer (CLAUDE.md #4 / #12) is the shell's strip directly
// above this card, on every signed-in page.
//
// Simplified (simplify plan, Stage 3): the run line (when, which horizon) moved IN here
// from a strip of its own; the "Top pick" pill went, because the standout is already a
// link in the sentence; and the third sentence ("23 stocks are rated Cautious or
// Bearish…") became its pill, which says the same count and filters to those stocks.
// Both pills are toggles that set the list's tier filter, so "pressed" and the chip
// under the toolbar can never disagree about what is showing.

export function BriefingCard({
  rows,
  params,
  runMeta,
  constructiveOn,
  weakOn,
  onConstructive,
  onWeak,
  horizonQuery,
}: {
  rows: BriefingRow[];
  params: AnalyzeRequest | null;
  runMeta: RunMeta | null;
  /** Is the list showing exactly High Conviction + Constructive right now? */
  constructiveOn: boolean;
  /** Is it showing exactly Cautious + Bearish? */
  weakOn: boolean;
  onConstructive: () => void;
  onWeak: () => void;
  /** `?…` horizon suffix (from the run) so the standout opens the same Major Cycle window. */
  horizonQuery: string;
}) {
  const briefing = buildBriefing(rows);
  const when = runTimeLabel(runMeta);
  const horizon = horizonLabel(params);

  return (
    <div className="briefing briefing--results" data-briefing>
      <BriefingRing constructive={briefing.constructivePlus} total={rows.length} />
      <div className="briefing-body">
        <div className="briefing-top">
          <div className="briefing-head">
            <h2 className="briefing-title">Analyst Briefing</h2>
            <InfoTip title="Analyst Briefing">
              A plain-English summary of this run — how many stocks rate Constructive or better,
              the standout name, and how many are rated Cautious or Bearish. Built from your
              results; the tier words are our ratings, not buy/sell calls. Information only — not
              financial advice.
            </InfoTip>
          </div>
          {/* Two groups so a phone can put the date and the horizon on lines of their
              own, and two unbreakable phrases inside each so a 320px phone wraps only
              between phrases — never "· / 11:33" or "+5% / / 252d". */}
          <p className="briefing-run" data-run-line>
            {when && <RunPhrases parts={when} />}
            {when && horizon && <span className="briefing-run-sep" aria-hidden="true"> · </span>}
            {horizon && <RunPhrases parts={horizon} />}
          </p>
        </div>

        {briefing.topPick ? (
          <>
            <p className="briefing-text">
              {/* The first two sentences; the third — the Cautious/Bearish count — is
                  the second pill below. */}
              {briefing.sentences.slice(0, 2).map((s, i) => (
                <span key={i}>
                  {renderSentence(s, briefing.topPick!.ticker, horizonQuery)}{' '}
                </span>
              ))}
            </p>
            {(briefing.constructivePlus > 0 || briefing.cautiousBearish > 0) && (
              <div className="briefing-pills">
                {briefing.constructivePlus > 0 && (
                  <button
                    type="button"
                    className="b-pill"
                    aria-pressed={constructiveOn}
                    data-pill="constructive"
                    onClick={onConstructive}
                  >
                    <span className="b-pill-dot" aria-hidden="true" />
                    Constructive or better
                  </button>
                )}
                {briefing.cautiousBearish > 0 && (
                  <button
                    type="button"
                    className="b-pill"
                    aria-pressed={weakOn}
                    data-pill="weak"
                    onClick={onWeak}
                  >
                    <span className="b-pill-n" style={{ color: 'var(--c-tier-5)' }}>
                      {briefing.cautiousBearish}
                    </span>{' '}
                    Cautious / Bearish
                  </button>
                )}
              </div>
            )}
          </>
        ) : (
          <p className="briefing-text">Run an analysis to generate your briefing.</p>
        )}

        {/* No disclaimer line of its own: the shell's strip states it on every signed-in
            page, directly above this card (simplify plan — one disclaimer, not two). */}
      </div>
    </div>
  );
}

/** "Medium horizon (-5% / +5% / 252d)", or null before a run has parameters. */
/** A run-line group: phrases that each stay whole, separated by ordinary spaces. */
function RunPhrases({ parts }: { parts: readonly [string, string] }) {
  return (
    <span className="briefing-run-group">
      <span className="briefing-run-phrase">{parts[0]}</span>{' '}
      <span className="briefing-run-phrase">{parts[1]}</span>
    </span>
  );
}

/** ["Medium horizon", "(-5% / +5% / 252d)"], or null when there are no run settings. */
function horizonLabel(params: AnalyzeRequest | null): [string, string] | null {
  if (!params) return null;
  if (params.preset === 'custom') {
    const p = params.pullbackThreshold ?? '?';
    const pr = params.profitThreshold ?? '?';
    const lb = params.lookbackBars ?? '?';
    return ['Custom horizon', `(${p}% / +${pr}% / ${lb}d)`];
  }
  const key = params.preset as PresetKey;
  const preset = PRESETS[key];
  return [
    `${PRESET_LABELS[key]} horizon`,
    `(${preset.pullbackThreshold}% / +${preset.profitThreshold}% / ${preset.lookbackBars}d)`,
  ];
}

/** ["Analysis run", "05 Dec 2026 · 11:32"], or null when the run has no time. */
function runTimeLabel(runMeta: RunMeta | null): [string, string] | null {
  const iso = runMeta?.finishedAt ?? runMeta?.startedAt;
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const date = d.toLocaleDateString('en-AU', { day: '2-digit', month: 'short', year: 'numeric' });
  const time = d.toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit', hour12: false });
  return ['Analysis run', `${date} · ${time}`];
}

// The score-ring avatar — mirrors the Stock Detail Verdict score-ring (a brand-blue
// arc on a faint track, big centred figure, caption beneath). The centre shows the
// COUNT of stocks rating Constructive or better (the meaningful headline number); the
// arc fills to that share of the run, and the caption gives the denominator. The
// figure font scales with its digit count so it stays clean from 1 to 1,000+ stocks.
function BriefingRing({ constructive, total }: { constructive: number; total: number }) {
  const R = 34;
  const C = 2 * Math.PI * R;
  const frac = total > 0 ? Math.min(constructive / total, 1) : 0;
  const offset = C * (1 - frac);
  const digits = String(constructive).length;
  const numSize = digits >= 4 ? 13 : digits === 3 ? 16 : 20;
  return (
    <div className="briefing-ring-block">
      <div
        className="briefing-ring"
        role="img"
        aria-label={`${constructive} of ${total} stocks rated Constructive or better`}
      >
        <svg viewBox="0 0 84 84" aria-hidden="true">
          <circle className="briefing-ring-bg" cx="42" cy="42" r={R} />
          <circle
            className="briefing-ring-fg"
            cx="42"
            cy="42"
            r={R}
            strokeDasharray={C.toFixed(2)}
            strokeDashoffset={offset.toFixed(2)}
          />
        </svg>
        <div className="briefing-ring-num" style={{ fontSize: numSize }}>
          {constructive}
        </div>
      </div>
      <div className="briefing-ring-cap">of {total}</div>
    </div>
  );
}

// Replace the {{TICKER}} placeholder in a briefing sentence with a real link to that
// stock's detail page (shown as the bare symbol, no .AX/.TO suffix). It was a <span
// role="link"> with its own key handling; a link is the element that already does that.
function renderSentence(sentence: string, ticker: string, horizonQuery: string) {
  const parts = sentence.split('{{TICKER}}');
  if (parts.length === 1) return sentence;
  return (
    <>
      {parts[0]}
      <Link href={tickerToPath(ticker) + horizonQuery} className="b-link">
        {tickerToUrlParts(ticker).symbol}
      </Link>
      {parts[1]}
    </>
  );
}

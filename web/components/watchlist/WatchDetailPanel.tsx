'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { MoveChart, SizeBars } from '@/components/watchlist/MoveCharts';
import { DistanceTip, OftenTip, PastTip, SizeTip } from '@/components/watchlist/WatchTips';
import { ModeSwitch, StockName } from '@/components/watchlist/parts';
import { fmtPrice } from '@/lib/format';
import { tickerToPath } from '@/lib/ticker';
import { MAX_BARS, START_SIZE, type DrawnMove, type WatchDetail, type WatchSummary } from '@/lib/watchlist/moves';
import { loadDetail, readyDetail } from '@/lib/watchlist/store';
import type { WatchItem } from '@/lib/watchlist/types';
import {
  answerFor, dayMonth, daysBetween, fallen, monthYear, nextSizes, risen, rowSentence, share, size, sizeStep, term, termRange,
} from '@/lib/watchlist/words';

type Mode = 'falls' | 'rises';

/** One stock: where it stands today, what happened the other times, and the prices. */
export function WatchDetailPanel({
  item,
  mode,
  onMode,
  onRemove,
  now,
}: {
  item: WatchItem;
  mode: Mode;
  onMode: (m: Mode) => void;
  onRemove: () => void;
  now: number;
}) {
  const s = item.stats;
  return (
    <article className="card wl-detail-card" data-watch-detail={item.ticker}>
      <div className="wl-detail-head">
        <StockName item={item} heading />
        {s && item.active && (
          <div className="wl-detail-price">
            <b>{fmtPrice(s.price, item.currency)}</b>
            <small>{dayMonth(s.last)} close</small>
          </div>
        )}
      </div>
      {s && item.active ? (
        <Measured item={item} stats={s} mode={mode} onMode={onMode} now={now} />
      ) : (
        <p className="wl-detail-plain">
          <Sentence item={item} mode={mode} now={now} />
          {!item.active && ' Its past prices are still on its page.'}
        </p>
      )}
      <div className="wl-detail-end">
        <button type="button" className="wl-link wl-link--remove" onClick={onRemove}>
          Remove
        </button>
        {/* ⚠️ prefetch={false}: opening a stock page counts toward a free reader's day. */}
        <Link href={tickerToPath(item.ticker)} prefetch={false} className="wl-link">
          Full stock page <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

export function Sentence({ item, mode, now }: { item: WatchItem; mode: Mode; now: number }) {
  return rowSentence(item, mode, now).map((p, i) =>
    p.strong ? (
      <b key={i} className={p.alert ? 'wl-alert' : undefined}>
        {p.text}
      </b>
    ) : (
      <span key={i} className={p.alert ? 'wl-alert' : undefined}>
        {p.text}
      </span>
    ),
  );
}

function Measured({
  item,
  stats: s,
  mode,
  onMode,
  now,
}: {
  item: WatchItem;
  stats: WatchSummary;
  mode: Mode;
  onMode: (m: Mode) => void;
  now: number;
}) {
  const falls = mode === 'falls';
  const since = s.first.slice(0, 4);
  const r = s.rise;
  const stale = rowSentence(item, mode, now).filter((p) => p.alert);
  return (
    <>
      <div className="wl-narrow-switch">
        <ModeSwitch mode={mode} onMode={onMode} />
      </div>
      {stale.length > 0 && (
        <p className="wl-detail-note">
          <b className="wl-alert">{stale.map((p) => p.text).join('')}</b>
        </p>
      )}
      <div className="wl-tiles">
        <div className="wl-tile">
          <span className="wl-tile-label">
            {falls ? 'Below high' : 'Up from low'}
            <DistanceTip falls={falls} />
          </span>
          <b className={falls ? 'wl-down' : 'wl-up'}>{falls ? fallen(s.below) : r ? risen(r.up) : '—'}</b>
          <small>
            {falls
              ? s.newHigh
                ? `new high on ${dayMonth(s.last)}`
                : `high was ${term(daysBetween(s.highDate, s.last))} ago`
              : r
                ? r.lowDate === s.last
                  ? `low was on ${dayMonth(s.last)}`
                  : `low was ${term(daysBetween(r.lowDate, s.last))} ago`
                : 'it has never fallen 10%'}
          </small>
        </div>
        <div className="wl-tile">
          <span className="wl-tile-label">
            How often
            <OftenTip falls={falls} />
          </span>
          <b>{falls ? share(s.belowShare) : r ? share(r.share) : '—'}</b>
          <small>
            {falls ? `of days since ${since} were this low or lower` : r ? `of days since ${r.since.slice(0, 4)} were this far up or more` : 'no low to measure from yet'}
          </small>
        </div>
      </div>
      {(falls || r) && <Past key={`${item.ticker} ${mode}`} item={item} stats={s} falls={falls} />}
    </>
  );
}

function Past({ item, stats: s, falls }: { item: WatchItem; stats: WatchSummary; falls: boolean }) {
  const [detail, setDetail] = useState<WatchDetail | null | undefined>(() => readyDetail(item));
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let gone = false;
    loadDetail(item).then(
      (d) => {
        if (gone) return;
        setFailed(false);
        setDetail(d);
      },
      () => !gone && setFailed(true),
    );
    return () => {
      gone = true;
    };
  }, [item, attempt]);

  if (detail) return <PastMoves detail={detail} stats={s} falls={falls} />;
  if (failed || detail === null) {
    return (
      <div className="wl-section" role="alert">
        <p className="wl-detail-plain">We couldn’t load its past {falls ? 'falls' : 'rises'}. This is a problem at our end.</p>
        <button
          type="button"
          className="tool-btn wl-retry"
          onClick={() => {
            setFailed(false);
            setAttempt((n) => n + 1);
          }}
        >
          Try again
        </button>
      </div>
    );
  }
  return <PastSkeleton />;
}

export function PastSkeleton() {
  return (
    <div className="wl-skeleton" aria-hidden="true" data-watch-loading>
      <span style={{ height: 62 }} />
      <span style={{ height: 120 }} />
      <span style={{ height: 150 }} />
      <span style={{ height: 230 }} />
    </div>
  );
}

/** The fall or rise to open with: the latest one that reached the setting, else the biggest. */
function firstPick(moves: readonly DrawnMove[], least: number): number {
  let latest = -1;
  let biggest = -1;
  moves.forEach((m, i) => {
    if (m.open) return;
    if (m.size >= least - 1e-9) latest = i;
    if (biggest < 0 || m.size > moves[biggest]!.size) biggest = i;
  });
  return latest >= 0 ? latest : biggest >= 0 ? biggest : moves.length - 1;
}

function PastMoves({ detail, stats: s, falls }: { detail: WatchDetail; stats: WatchSummary; falls: boolean }) {
  const today = falls ? -s.below : (s.rise?.up ?? 0);
  const start = Math.max(today, START_SIZE);
  const small = today < START_SIZE;
  const [least, setLeast] = useState(start);
  const [picked, setPicked] = useState<number | null>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);

  const moves = falls ? detail.falls : detail.rises;
  const drawn = falls ? detail.drawnFalls : detail.drawnRises;
  const word = falls ? 'fall' : 'rise';
  const answer = answerFor(moves, least);
  const biggest = moves.reduce((m, x) => Math.max(m, x[1]), 0);
  const step = nextSizes(falls ? 'falls' : 'rises', least, start, biggest);
  const atStart = Math.abs(least - start) < 0.0005;
  const change = (v: number | null) => {
    if (v === null) return;
    setLeast(v);
    setPicked(null);
  };

  const at = picked ?? firstPick(drawn, least);
  const shown = drawn[at];
  const finished = drawn.filter((m) => !m.open).length;
  const go = (by: number) => setPicked(Math.max(0, Math.min(drawn.length - 1, at + by)));

  return (
    <>
      <div className="wl-section">
        <div className="wl-setting">
          <div>
            <span className="wl-setting-name">
              {falls ? 'Fall size' : 'Rise size'}
              <SizeTip falls={falls} />
            </span>
            {atStart ? (
              <small>{small ? `starts at 10%, as today’s ${word} is small` : `set to today’s ${word}`}</small>
            ) : (
              <button type="button" className="wl-link" onClick={() => change(start)}>
                {small ? 'Back to 10%' : `Back to today’s ${word}`}
              </button>
            )}
          </div>
          <div className="wl-stepper" role="group" aria-label={falls ? 'Fall size' : 'Rise size'}>
            <button type="button" aria-label="Smaller" disabled={step.down === null} onClick={() => change(step.down)}>
              −
            </button>
            <output aria-live="polite" data-watch-size>
              {sizeStep(least, falls)}
            </output>
            <button type="button" aria-label="Bigger" disabled={step.up === null} onClick={() => change(step.up)}>
              +
            </button>
          </div>
        </div>

        <div className="wl-answer" data-watch-answer>
          {answer ? (
            <>
              <h3>
                How far {answer.n === 1 ? `that ${word}` : `those ${word}s`} went
                <PastTip falls={falls} />
              </h3>
              <p>
                {answer.n} past {word}
                {answer.n > 1 && 's'} of {sizeStep(least, falls)} or more since {s.first.slice(0, 4)}.{' '}
                {falls ? 'Getting back took ' : answer.n === 1 ? 'It took ' : 'They took '}
                <b>{termRange(answer.minDays, answer.maxDays)}</b>
                {answer.n > 2 && ` (middle: ${term(answer.middleDays)})`}.
              </p>
              {answer.n === 1 ? (
                <div className="wl-three wl-three--one">
                  <Box name="Only time" value={signed(answer.smallest[1], falls)} note={timeNote(answer.smallest[2], falls)} falls={falls} />
                </div>
              ) : (
                <div className={`wl-three${answer.n === 2 ? ' wl-three--two' : ''}`}>
                  <Box name="Smallest" value={signed(answer.smallest[1], falls)} note={timeNote(answer.smallest[2], falls)} falls={falls} />
                  {answer.n > 2 && (
                    <Box name="Middle" value={signed(answer.middleSize, falls)} note={falls ? 'half fell further' : 'half went further'} falls={falls} />
                  )}
                  <Box name="Biggest" value={signed(answer.biggest[1], falls)} note={timeNote(answer.biggest[2], falls)} falls={falls} />
                </div>
              )}
            </>
          ) : (
            <Never falls={falls} least={least} atToday={atStart && !small} everBack={s.everBack} moves={moves} />
          )}
        </div>
      </div>

      {shown && (
        <div className="wl-pair">
          <div className="wl-section">
            <h3>Past {word}s</h3>
            <p>
              {finished === 0
                ? `None finished yet. This is its first ${word}.`
                : `${finished >= MAX_BARS ? `Its ${MAX_BARS} ${falls ? 'deepest' : 'biggest'}, in order. ` : ''}${
                    answer ? `Dark bars reached ${signedStep(least, falls)}. ` : ''
                  }Pick one to see it.`}
            </p>
            <SizeBars moves={drawn} mode={falls ? 'falls' : 'rises'} least={least} nowSize={today} picked={at} onPick={setPicked} />
          </div>
          <div
            className="wl-section wl-one"
            onTouchStart={(e) => {
              const t = e.touches[0];
              swipe.current = t && e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
            }}
            onTouchEnd={(e) => {
              const t = e.changedTouches[0];
              const s0 = swipe.current;
              swipe.current = null;
              if (!t || !s0) return;
              const dx = t.clientX - s0.x;
              if (Math.abs(dx) > 45 && Math.abs(dx) > 1.5 * Math.abs(t.clientY - s0.y)) go(dx < 0 ? 1 : -1);
            }}
          >
            <div className="wl-one-head">
              {drawn.length > 1 && (
                <button type="button" className="wl-arrow" aria-label={`Earlier ${word}`} disabled={at === 0} onClick={() => go(-1)}>
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>
              )}
              <div aria-live="polite">
                <h3 className="wl-says">
                  {monthYear(shown.from)} {word}
                </h3>
                <p>{caption(shown, falls, today)}</p>
              </div>
              {drawn.length > 1 && (
                <button type="button" className="wl-arrow" aria-label={`Later ${word}`} disabled={at === drawn.length - 1} onClick={() => go(1)}>
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
              )}
            </div>
            <MoveChart
              move={shown}
              mode={falls ? 'falls' : 'rises'}
              label={`Price chart. ${monthYear(shown.from)} ${word}: ${caption(shown, falls, today)}.`}
            />
          </div>
        </div>
      )}
      <p className="wl-past-note">The past may not repeat. Some stocks never get back to their high.</p>
    </>
  );
}

const signed = (v: number, falls: boolean) => (falls ? fallen(v) : risen(v));
const signedStep = (v: number, falls: boolean) => `${falls ? '−' : '+'}${sizeStep(v, falls)}`;
const timeNote = (days: number, falls: boolean) => `${falls ? 'back in' : 'in'} ${term(days)}`;

function caption(m: DrawnMove, falls: boolean, today: number): string {
  if (!falls) return m.open ? `up ${size(m.size)} in ${term(m.days)} so far` : `rose ${size(m.size)} in ${term(m.days)}`;
  return m.open ? `down ${size(today)} now, ${term(m.days)} so far` : `down ${size(m.size)}, back in ${term(m.days)}`;
}

function Box({ name, value, note, falls }: { name: string; value: string; note: string; falls: boolean }) {
  return (
    <div>
      <span>{name}</span>
      <b className={falls ? 'wl-down' : 'wl-up'}>{value}</b>
      <small>{note}</small>
    </div>
  );
}

/** No finished one this big: say so, and what the biggest was. */
function Never({
  falls,
  least,
  atToday,
  everBack,
  moves,
}: {
  falls: boolean;
  least: number;
  atToday: boolean;
  everBack: boolean;
  moves: WatchDetail['falls'];
}) {
  const biggest = moves.reduce<WatchDetail['falls'][number] | null>((m, x) => (!m || x[1] > m[1] ? x : m), null);
  if (falls) {
    if (!everBack) return <h3 className="wl-says">It has never been back at its first high</h3>;
    return (
      <>
        <h3 className="wl-says">It has never come back from a fall {atToday ? 'this deep' : `of ${sizeStep(least, falls)} or more`}</h3>
        {biggest && (
          <p>
            The deepest fall it came back from was {size(biggest[1])}. That took <b>{term(biggest[2])}</b>.
          </p>
        )}
      </>
    );
  }
  if (!biggest) return <h3 className="wl-says">This is its first rise</h3>;
  return (
    <>
      <h3 className="wl-says">{atToday ? 'This is its biggest rise so far' : `No past rise of ${sizeStep(least, falls)} or more`}</h3>
      <p>
        Its biggest finished rise was {risen(biggest[1])}. That took <b>{term(biggest[2])}</b>.
      </p>
    </>
  );
}

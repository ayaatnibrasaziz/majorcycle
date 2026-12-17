'use client';

import { useId } from 'react';

import { InfoTip } from '@/components/ui/InfoTip';
import { useNumberDraft } from '@/lib/numberDraft';
import { boundError, CUSTOM_PARAM_BOUNDS, PRESETS } from '@/lib/presets';
import { cn } from '@/lib/utils';

// The investing horizon (simplify plan, Stage 2). Three cards on the page — Short,
// Medium, Long — and the three numbers behind them in Customise. Editing a number
// makes the horizon Custom: no card stays pressed, and a small "Custom" label beside
// the title shows the numbers in use, so the page never claims a horizon it is not
// running. Tapping a card puts its own numbers back.

export type PresetChoice = 'short' | 'medium' | 'long' | 'custom';

export interface HorizonValue {
  preset: PresetChoice;
  pullbackThreshold: number;
  profitThreshold: number;
  lookbackBars: number;
}

const PRESET_CARDS: { value: Exclude<PresetChoice, 'custom'>; name: string; horizon: string }[] = [
  { value: 'short', name: 'Short-Term', horizon: '~3 Months' },
  { value: 'medium', name: 'Medium-Term', horizon: '~1 Year' },
  { value: 'long', name: 'Long-Term', horizon: '~3 Years' },
];

/** Returns an error message if the (custom) params are out of contract bounds. */
export function validateHorizon(v: HorizonValue): string | null {
  if (v.preset !== 'custom') return null;
  const b = CUSTOM_PARAM_BOUNDS;
  if (!(v.pullbackThreshold >= b.pullbackThreshold.min && v.pullbackThreshold <= b.pullbackThreshold.max))
    return `Pullback must be between ${b.pullbackThreshold.min} and ${b.pullbackThreshold.max}.`;
  if (!(v.profitThreshold >= b.profitThreshold.min && v.profitThreshold <= b.profitThreshold.max))
    return `Profit must be between ${b.profitThreshold.min} and ${b.profitThreshold.max}.`;
  if (
    !Number.isInteger(v.lookbackBars) ||
    !(v.lookbackBars >= b.lookbackBars.min && v.lookbackBars <= b.lookbackBars.max)
  )
    return `Lookback must be a whole number between ${b.lookbackBars.min} and ${b.lookbackBars.max}.`;
  return null;
}

/** "−6 / +5 / 252": the three numbers a Custom horizon is running, as the label shows them. */
export function customSummary(v: HorizonValue): string {
  const n = (x: number) => (Number.isFinite(x) ? String(x) : '?');
  const plus = (x: number) => (Number.isFinite(x) && x > 0 ? `+${x}` : n(x));
  return `${n(v.pullbackThreshold)} / ${plus(v.profitThreshold)} / ${n(v.lookbackBars)}`;
}

/** The Investing horizon card: three presets, with the Custom label when one is not in use. */
export function HorizonCard({
  value,
  onChange,
}: {
  /** Null while the tour waits for the reader to choose one: no card is pressed. */
  value: HorizonValue | null;
  onChange: (v: HorizonValue) => void;
}) {
  const selectPreset = (preset: Exclude<PresetChoice, 'custom'>) => {
    const p = PRESETS[preset];
    onChange({
      preset,
      pullbackThreshold: p.pullbackThreshold,
      profitThreshold: p.profitThreshold,
      lookbackBars: p.lookbackBars,
    });
  };

  return (
    <section className="card" aria-labelledby="run-horizon-title">
      <div className="card-header gap-2">
        <h2 id="run-horizon-title" className="card-title inline-flex items-center gap-1.5">
          Investing horizon
          <InfoTip title="Investing horizon">
            How far ahead you are looking. Short ≈ 3 months, Medium ≈ 1 year, Long ≈ 3 years.
            Change the numbers under Customise.
          </InfoTip>
        </h2>
        {value?.preset === 'custom' && (
          <span className="run-custom-chip" data-custom-horizon>
            <span className="sr-only">Custom horizon in use: </span>
            Custom · {customSummary(value)}
          </span>
        )}
      </div>
      <div className="card-body">
        {/* ⚠️ `flex-wrap` — H2 follow-up, 2026-09-16: the row's min-content can exceed its
            card at 320px, and wrapping is decided by the labels rather than a width. */}
        <div className="flex flex-wrap gap-2">
          {PRESET_CARDS.map((c) => (
            <button
              key={c.value}
              type="button"
              onClick={() => selectPreset(c.value)}
              aria-pressed={value?.preset === c.value}
              data-preset={c.value}
              className="preset-btn"
            >
              {/* "-Term" steps aside on a narrow phone, where "Medium-Term" alone broke onto
                  two lines and left the row uneven (owner, 13 Dec): Short / Medium / Long,
                  as the Stocks page's horizon chips already say. */}
              <div className="preset-btn-name">
                {/* Seen: "Medium-Term", or "Medium" on a narrow phone. Heard: always the
                    whole name in one piece, which contains what is seen (label in name). */}
                <span aria-hidden="true">
                  {c.name.replace(/-Term$/, '')}
                  <span className="preset-btn-term">-Term</span>
                </span>
                <span className="sr-only">{c.name}</span>
              </div>
              <div className="preset-btn-horizon">{c.horizon}</div>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Customise's Advanced parameters: the three numbers. Editing one makes the horizon Custom. */
export function AdvancedFields({
  value,
  onChange,
}: {
  value: HorizonValue;
  onChange: (v: HorizonValue) => void;
}) {
  const editField = (patch: Partial<HorizonValue>) => onChange({ ...value, ...patch, preset: 'custom' });

  // Per-field validity for instant, field-local feedback. Presets are always in
  // bounds, so these only ever fire for a hand-edited (Custom) value.
  const pullbackErr = boundError(value.pullbackThreshold, CUSTOM_PARAM_BOUNDS.pullbackThreshold);
  const profitErr = boundError(value.profitThreshold, CUSTOM_PARAM_BOUNDS.profitThreshold);
  const lookbackErr = boundError(value.lookbackBars, CUSTOM_PARAM_BOUNDS.lookbackBars, true);

  return (
    <div className="flex flex-col gap-2.5">
      <Field
        label="Pullback Threshold %"
        tip="How deep a dip must be to count as a real pullback event in the cycle. More negative = only larger dips count."
        value={value.pullbackThreshold}
        step={0.5}
        error={pullbackErr}
        onChange={(n) => editField({ pullbackThreshold: n })}
      />
      <Field
        label="Profit Threshold %"
        tip="How large a rally must be to count as a real recovery event. Higher = only bigger rallies count."
        value={value.profitThreshold}
        step={0.5}
        error={profitErr}
        onChange={(n) => editField({ profitThreshold: n })}
      />
      <Field
        label="Rolling Lookback (bars)"
        tip="How far back the cycle engine scans for highs and lows. 1 bar = 1 trading day (~252 = 1 year)."
        value={value.lookbackBars}
        step={1}
        error={lookbackErr}
        // Not rounded here: a rounded value no longer matches the box, which would
        // rewrite "252.5" to "253" under the reader's cursor. "Whole number only."
        // says what is wrong and the Run button waits.
        onChange={(n) => editField({ lookbackBars: n })}
      />
    </div>
  );
}

function Field({
  label,
  tip,
  value,
  step,
  error,
  onChange,
}: {
  label: string;
  tip: string;
  value: number;
  step: number;
  error: string | null;
  onChange: (n: number) => void;
}) {
  /*
   * ⚠️ `aria-invalid` ALONE TELLS A SCREEN-READER USER THE FIELD IS WRONG AND NEVER
   * WHAT IS WRONG WITH IT. These bounds are terse on purpose — "Min 21." — so the
   * message is the only thing that says what a valid value would be, and without
   * this id the reader hears "invalid" and has to go hunting for it (audit 5A-101).
   */
  const errorId = useId();

  // The box keeps what was typed and refuses a leading zero — shared with Browse
  // (lib/numberDraft.ts), so the two Custom horizons behave the same.
  const draft = useNumberDraft(value, onChange);
  const shown = draft.typingError ?? error;

  return (
    <div>
      {/* Label left, box right: the label is short, the number shorter, and a row each
          keeps all three in one glance inside a phone's sheet. */}
      <div className="set-field-row">
        <div className="set-field-label">
          {label}
          <InfoTip title={label}>{tip}</InfoTip>
        </div>
        <input
          type="number"
          value={draft.inputValue}
          step={step}
          aria-label={label}
          aria-invalid={shown !== null}
          aria-describedby={shown ? errorId : undefined}
          onChange={draft.onInput}
          className={cn('set-field-input', shown && 'set-field-input--error')}
        />
      </div>
      {shown && (
        <p id={errorId} className="mt-1 text-right text-[10.5px] font-semibold text-[var(--status-danger)]">
          {shown}
        </p>
      )}
    </div>
  );
}

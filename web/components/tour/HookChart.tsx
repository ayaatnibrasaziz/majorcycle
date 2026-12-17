'use client';

/**
 * Step 1's picture: Meta's real closing prices, one a week, March 2021 to February 2024.
 * Frozen history, so it is a list of numbers here and not a query.
 *
 * ⚠️ The labels are HTML over the drawing, never <text> inside a scaled <svg>: at 320px an
 * svg label shrinks with the picture and cannot be read.
 */
const CLOSES = [262, 266, 287, 280, 296, 310, 303, 298, 322, 316, 313, 313, 326, 327, 328, 327, 338, 351, 347, 338, 366, 353, 360, 360, 356, 369, 373, 375, 361, 350, 340, 327, 322, 322, 320, 338, 338, 342, 330, 304, 327, 331, 332, 333, 329, 329, 300, 299, 235, 217, 204, 208, 198, 186, 214, 220, 223, 220, 208, 182, 199, 202, 197, 192, 193, 189, 174, 162, 169, 159, 169, 163, 168, 158, 166, 179, 166, 160, 159, 168, 145, 139, 134, 132, 126, 129, 98, 90, 112, 111, 110, 122, 115, 118, 117, 119, 129, 136, 138, 150, 185, 172, 171, 169, 183, 178, 194, 204, 210, 214, 219, 211, 238, 231, 232, 243, 260, 270, 262, 278, 286, 284, 288, 306, 291, 322, 308, 299, 281, 283, 294, 295, 297, 296, 297, 312, 312, 306, 294, 312, 326, 332, 335, 322, 330, 332, 350, 351, 349, 371, 380, 390, 470, 464, 469, 480];
const HIGH = 27;
const LOW = 87;
const NEW_HIGH = 150;

const MIN = 60;
const MAX = 490;
const x = (i: number) => (i / (CLOSES.length - 1)) * 100;
const y = (v: number) => 100 - ((v - MIN) / (MAX - MIN)) * 100;
const LINE = CLOSES.map((c, i) => `${i ? 'L' : 'M'}${x(i).toFixed(2)},${y(c).toFixed(2)}`).join('');

const MARKS = [
  { at: HIGH, when: 'Sep 2021', what: 'High', tone: 'ink', side: 'up' },
  { at: LOW, when: 'Nov 2022', what: '−76%', tone: 'down', side: 'down' },
  { at: NEW_HIGH, when: 'Jan 2024', what: 'New high', tone: 'up', side: 'up' },
] as const;

export function HookChart() {
  return (
    <div
      className="tour-hook"
      role="img"
      aria-label="Meta: from a high in September 2021, down 76% by November 2022, to a new high by January 2024"
    >
      <div className="tour-hook-plot" aria-hidden="true">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <path className="tour-hook-fill" d={`${LINE}L100,100L0,100Z`} />
          <path className="tour-hook-line" pathLength={1} d={LINE} vectorEffect="non-scaling-stroke" />
        </svg>
        {MARKS.map((m) => (
          <span
            key={m.when}
            className={`tour-hook-mark tour-hook-mark--${m.tone} tour-hook-mark--${m.side}`}
            style={{ left: `${x(m.at)}%`, top: `${y(CLOSES[m.at]!)}%`, animationDelay: `${(0.5 + (m.at / CLOSES.length) * 1.4).toFixed(2)}s` }}
          >
            <i />
            <span>
              <b>{m.what}</b>
              <small>{m.when}</small>
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

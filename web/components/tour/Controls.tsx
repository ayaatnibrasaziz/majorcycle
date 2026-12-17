import { ChevronLeft } from 'lucide-react';

import { TOUR_LAST_STEP } from '@/lib/tour/progress';

/** "7 of 17", its bar, and the quiet way out. */
export function Progress({ step, onLater }: { step: number; onLater?: () => void }) {
  return (
    <div className="tour-progress">
      <div className="tour-progress-bar" aria-hidden="true">
        <div
          key={step}
          className="tour-progress-fill"
          style={{ width: `${(step / TOUR_LAST_STEP) * 100}%`, ['--from' as string]: `${((step - 1) / step) * 100}%` }}
        />
      </div>
      <span className="tour-progress-n">{`${step} of ${TOUR_LAST_STEP}`}</span>
      {onLater && (
        <button type="button" className="tour-later" onClick={onLater}>
          Finish later
        </button>
      )}
    </div>
  );
}

export function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="tour-back" onClick={onClick}>
      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
      Back
    </button>
  );
}

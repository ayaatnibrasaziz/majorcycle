'use client';

import { AlertCircle, Check, X } from 'lucide-react';

import type { RequestNoticeState } from '@/lib/useTickerRequest';

/**
 * The result of a ticker request, the same wherever a ticker can be requested (Stocks
 * search, the Results "couldn't be scored" strip). Success and failure are told apart
 * by colour, icon AND role (beta review E-12: a failed request once showed in the same
 * box with the same tick as a successful one).
 */
export function RequestNotice({
  notice,
  onDismiss,
}: {
  notice: RequestNoticeState;
  onDismiss: () => void;
}) {
  return (
    <div
      className={notice.ok ? 'req-notice' : 'req-notice req-notice--error'}
      role={notice.ok ? 'status' : 'alert'}
      data-request-notice
    >
      {notice.ok ? (
        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{notice.text}</span>
      <button type="button" className="req-notice-x" onClick={onDismiss} aria-label="Dismiss">
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}

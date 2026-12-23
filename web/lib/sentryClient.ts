import * as Sentry from '@sentry/nextjs';

import { BROWSER_NOISE, isGoogleSignInNoise, sharedOptions } from './sentryOptions';

/**
 * The browser SDK itself, started by being imported. ⚠️ Only `lib/sentryLater.ts` may
 * import this file, and only with `import()`: a static import anywhere puts the SDK back
 * on the first download of every page (`e2e/observability.spec.ts` reads for one).
 */
Sentry.init({
  ...sharedOptions,
  ignoreErrors: [...BROWSER_NOISE],
  // Google's sign-in script failing inside itself is not ours to fix (MAJORCYCLE-WEB-F).
  beforeSend: (event) => (isGoogleSignInNoise(event) ? null : sharedOptions.beforeSend(event)),
});

/** An error nothing caught, marked so — Sentry's own "high priority" email rule reads it. */
export function captureUnhandled(error: unknown, type: 'onerror' | 'onunhandledrejection'): void {
  Sentry.captureException(error, { mechanism: { type, handled: false } });
}

export function capture(error: unknown): void {
  Sentry.captureException(error);
}

/** A fact worth counting, not a fault: level info, so it sends nobody an email. */
export function captureNote(message: string, detail: string): void {
  Sentry.captureMessage(message, { level: 'info', tags: { detail }, fingerprint: [message, detail] });
}

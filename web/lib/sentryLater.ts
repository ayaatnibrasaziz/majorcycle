import { SENTRY_DSN } from './sentryOptions';
import { whenLoaded } from './whenLoaded';

/**
 * Error monitoring in the browser, loaded AFTER the page works.
 *
 * ⚠️ WHY (2026-12-22). The SDK is ~55 KB on the wire and was part of the first download
 * of every page, ahead of React, so on a slow phone it stood between the reader and the
 * first button that works. Nothing it does is needed before then.
 *
 * ⚠️ WHY NOTHING IS LOST. Two small listeners stand in from the first moment and hold
 * what they hear; the first error also fetches the SDK at once instead of waiting. When
 * it arrives the held errors are handed over and its own listeners take over. If the
 * download itself fails, the page carries on: monitoring must never be the failure.
 */
type Kind = 'onerror' | 'onunhandledrejection';

/** `load` may never come (lib/whenLoaded.ts), and the SDK must still start. */
const LOAD_CAP_MS = 6000;
/** A page throwing in a loop must not fill the phone's memory while the SDK downloads. */
const HELD_MAX = 20;

let sdk: Promise<typeof import('./sentryClient')> | null = null;
const held: { error: unknown; kind: Kind }[] = [];

function hold(error: unknown, kind: Kind): void {
  if (held.length < HELD_MAX) held.push({ error, kind });
  void loadSdk();
}
const onError = (e: ErrorEvent) => hold(e.error ?? e.message, 'onerror');
const onRejection = (e: PromiseRejectionEvent) => hold(e.reason, 'onunhandledrejection');

function loadSdk(): Promise<typeof import('./sentryClient') | null> {
  sdk ??= import('./sentryClient').then((m) => {
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
    for (const { error, kind } of held.splice(0)) m.captureUnhandled(error, kind);
    return m;
  });
  return sdk.catch(() => {
    // Not remembered, so a later error can try the download again.
    sdk = null;
    return null;
  });
}

/** Called once, by `instrumentation-client.ts`. A no-op while monitoring is off. */
export function startBrowserMonitoring(): void {
  if (!SENTRY_DSN) return;
  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);
  whenLoaded(() => {
    // Safari has no requestIdleCallback; there, a moment after load.
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(() => void loadSdk(), { timeout: 3000 });
    } else {
      window.setTimeout(() => void loadSdk(), 1000);
    }
  }, LOAD_CAP_MS);
}

/** For the error pages, which have already shown the reader something. */
export function reportBrowserError(error: unknown): void {
  if (!SENTRY_DSN) return;
  void loadSdk().then((m) => m?.capture(error));
}

/** A count of something unexpected but harmless. Waits for the SDK like everything else. */
export function reportBrowserNote(message: string, detail: string): void {
  if (!SENTRY_DSN) return;
  void loadSdk().then((m) => m?.captureNote(message, detail));
}

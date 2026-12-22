'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { preconnect } from 'react-dom';

import { CAPTCHA_REQUIRED, TURNSTILE_ORIGIN, TURNSTILE_SCRIPT, TURNSTILE_SITE_KEY } from '@/lib/turnstile';

/**
 * The Turnstile widget and the one hook every auth form uses to drive it.
 *
 * The protection is Supabase's, not this component's — read `lib/turnstile.ts`
 * first. This only obtains a token for Supabase to verify.
 */

interface TurnstileApi {
  render(el: HTMLElement, opts: Record<string, unknown>): string;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

/**
 * WHEN the check may start: once the page has finished loading, or the moment the
 * reader touches anything, whichever comes first (2026-12-02).
 *
 * ⚠️ Why it waits. Cloudflare's challenge is the heaviest thing on the page — about
 * 1.7 MB, measured on the live `/signup` — against ~1 MB for everything of ours.
 * Started at hydration it competed with the page itself on a slow phone, and the
 * analytics tags (which wait for an idle moment) were pushed out to ~10 s on
 * Lighthouse's slow-4G profile, so a visitor from an ad who left sooner was never
 * counted. Started after `load`, the page and the counting go first.
 *
 * ⚠️ Why the reader can bring it forward. Focusing the email box, tapping, or a
 * password manager filling the form all count, so anyone who means to submit has a
 * check already running; typing an email and a password takes longer than the
 * check. NOTHING about the protection changes: the button still waits for a token,
 * and Supabase still verifies every token server-side (lib/turnstile.ts).
 */
let armed: Promise<void> | null = null;
function whenArmed(): Promise<void> {
  armed ??= new Promise<void>((resolve) => {
    const events = ['pointerdown', 'keydown', 'focusin', 'input'] as const;
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      for (const e of events) document.removeEventListener(e, go, true);
      resolve();
    };
    for (const e of events) document.addEventListener(e, go, { capture: true, passive: true });
    const afterLoad = () => {
      const idle = (window as Window & {
        requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      }).requestIdleCallback;
      // `timeout`: a busy page must not postpone the check indefinitely.
      if (idle) idle(go, { timeout: 1000 });
      else window.setTimeout(go, 200);
    };
    if (document.readyState === 'complete') afterLoad();
    else window.addEventListener('load', afterLoad, { once: true });
  });
  return armed;
}

/**
 * One script for the whole page, however many forms mount. A failed load clears
 * the promise so the next mount can try again rather than inheriting the failure.
 */
let loading: Promise<TurnstileApi> | null = null;
const SCRIPT_LIMIT_MS = 30_000;
function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script');
    // Allowed by URL: the CSP names Cloudflare's origin on every page while the
    // check is on (lib/turnstile.ts `turnstileCspOrigin`), so no nonce is needed.
    script.src = TURNSTILE_SCRIPT;
    script.async = true;
    script.onload = () =>
      window.turnstile ? resolve(window.turnstile) : reject(new Error('turnstile missing'));
    const failed = () => {
      loading = null;
      reject(new Error('turnstile failed to load'));
    };
    script.onerror = failed;
    // A connection that hangs fires neither event, and a reader who has already pressed
    // the button would wait for good. Rejecting after a late success changes nothing.
    window.setTimeout(failed, SCRIPT_LIMIT_MS);
    document.head.appendChild(script);
  });
  return loading;
}

/** Below this the "flexible" widget (300px minimum) would push a 320px phone sideways. */
const FLEXIBLE_MIN_PX = 300;

function TurnstileWidget({
  action,
  onToken,
  onFail,
}: {
  action: string;
  onToken: (token: string | null) => void;
  onFail: () => void;
}) {
  const slot = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  // Open the connection to Cloudflare now, while the script itself waits for
  // `whenArmed()`: the handshake is a few kilobytes, and on a slow phone it is
  // most of what the first request would otherwise wait for.
  preconnect(TURNSTILE_ORIGIN);

  useEffect(() => {
    let widgetId: string | null = null;
    let cancelled = false;
    whenArmed()
      .then(loadTurnstile)
      .then((api) => {
        if (cancelled || !slot.current) return;
        widgetId = api.render(slot.current, {
          sitekey: TURNSTILE_SITE_KEY,
          action,
          // Invisible unless Cloudflare genuinely needs the reader to click: for
          // nearly everyone the form looks exactly as it did before.
          appearance: 'interaction-only',
          size: slot.current.clientWidth < FLEXIBLE_MIN_PX ? 'compact' : 'flexible',
          theme: 'light',
          'refresh-expired': 'auto',
          callback: (token: string) => {
            setFailed(false);
            onToken(token);
          },
          'expired-callback': () => onToken(null),
          'error-callback': () => {
            onToken(null);
            setFailed(true);
            onFail();
          },
        });
      })
      .catch(() => {
        if (cancelled) return;
        setFailed(true);
        onFail();
      });
    return () => {
      cancelled = true;
      if (widgetId && window.turnstile) window.turnstile.remove(widgetId);
    };
  }, [action, onToken, onFail]);

  return (
    <>
      <div ref={slot} className="turnstile-slot" />
      {failed && (
        <p role="alert" className="text-[12px] leading-relaxed text-[var(--status-danger-ink)]">
          We couldn&rsquo;t run our quick security check. Check your connection, or allow
          challenges.cloudflare.com if you use a content blocker, then reload the page.
        </p>
      )}
    </>
  );
}

/**
 * The token for ONE submission.
 *
 * - `take()` is what a submit handler awaits: the options for the Supabase call, or
 *   `null` when the check could not run (the widget has said why on screen). It resolves
 *   at once when the check has already passed. While it waits, `waiting` is true and the
 *   button says so.
 *   ⚠️ WHY (2026-12-22): the button used to stay grey until the check passed, with nothing
 *   saying why. On a slow phone that is seconds of a form that looks broken. Now the
 *   reader presses when they are ready and the form finishes by itself. NOTHING about the
 *   protection changes: no request leaves without a token, and Supabase verifies it.
 * - `failed` keeps the button off once the check cannot run at all.
 * - `ready` / `options` are for a control that simply waits (the resend link, `/account`).
 * - ⚠️ `renew()` after every FAILED attempt. A Turnstile token is single-use:
 *   Supabase spends it verifying, so a reader who mistypes a password and tries
 *   again would otherwise be refused with no way forward but a reload. NOT after a
 *   success that replaces the form — a check started while the reader is leaving
 *   is one Cloudflare may draw on screen (the owner saw it, 2026-09-25). A form
 *   that stays on screen after success (`/account` password) renews then too.
 */
export type CaptchaOptions = { captchaToken?: string };

export function useCaptcha(action: string): {
  ready: boolean;
  failed: boolean;
  waiting: boolean;
  options: CaptchaOptions;
  take: () => Promise<CaptchaOptions | null>;
  widget: ReactNode;
  renew: () => void;
} {
  const [token, setToken] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [round, setRound] = useState(0);
  const current = useRef<string | null>(null);
  const broken = useRef(false);
  const waiters = useRef<((options: CaptchaOptions | null) => void)[]>([]);

  const settle = useCallback((options: CaptchaOptions | null) => {
    const list = waiters.current;
    waiters.current = [];
    setWaiting(false);
    for (const resolve of list) resolve(options);
  }, []);
  const onToken = useCallback(
    (next: string | null) => {
      current.current = next;
      setToken(next);
      if (!next) return;
      broken.current = false;
      setFailed(false);
      settle({ captchaToken: next });
    },
    [settle],
  );
  const onFail = useCallback(() => {
    broken.current = true;
    setFailed(true);
    settle(null);
  }, [settle]);

  return {
    ready: !CAPTCHA_REQUIRED || token !== null,
    failed,
    waiting,
    options: token ? { captchaToken: token } : {},
    take: () => {
      if (!CAPTCHA_REQUIRED) return Promise.resolve({});
      if (current.current) return Promise.resolve({ captchaToken: current.current });
      if (broken.current) return Promise.resolve(null);
      setWaiting(true);
      return new Promise((resolve) => waiters.current.push(resolve));
    },
    // `key={round}` remounts the widget, which is Turnstile's documented way to get
    // a fresh token; a stale one can then never be sent twice.
    widget: CAPTCHA_REQUIRED ? (
      <TurnstileWidget key={round} action={action} onToken={onToken} onFail={onFail} />
    ) : null,
    renew: () => {
      current.current = null;
      broken.current = false;
      setToken(null);
      setFailed(false);
      setRound((r) => r + 1);
    },
  };
}

/** What a submit button says while `take()` waits. One wording for every form. */
export const CHECKING_LABEL = 'Checking you’re human…';

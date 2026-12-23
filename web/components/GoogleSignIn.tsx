'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { preconnect, preload } from 'react-dom';
import Script from 'next/script';
import { Loader2 } from 'lucide-react';
import { GoogleButton } from '@/components/GoogleButton';
import { track } from '@/lib/analytics';
import { CLIENT_LOAD_FAILED, loadSupabase } from '@/lib/supabase/later';
import { friendlyAuthError } from '@/lib/authErrors';
import { getSiteURL, safeNextPath, withTourMark } from '@/lib/url';
import { useHydrated } from '@/lib/useHydrated';

// ── Minimal typings for the Google Identity Services (GIS) client ────────────
interface CredentialResponse {
  credential: string;
}
interface GoogleIdApi {
  initialize(config: {
    client_id: string;
    callback: (response: CredentialResponse) => void;
    nonce?: string;
    use_fedcm_for_prompt?: boolean;
    cancel_on_tap_outside?: boolean;
    itp_support?: boolean;
  }): void;
  renderButton(
    parent: HTMLElement,
    options: {
      type?: 'standard' | 'icon';
      theme?: 'outline' | 'filled_blue' | 'filled_black';
      size?: 'small' | 'medium' | 'large';
      text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
      shape?: 'rectangular' | 'pill' | 'circle' | 'square';
      logo_alignment?: 'left' | 'center';
      width?: number;
    }
  ): void;
  prompt(): void;
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdApi } };
  }
}

const GSI_SCRIPT = 'https://accounts.google.com/gsi/client';

const SUPABASE_ORIGIN = process.env['NEXT_PUBLIC_SUPABASE_URL']
  ? new URL(process.env['NEXT_PUBLIC_SUPABASE_URL']).origin
  : null;

interface GoogleSignInProps {
  /** Where to land after a successful sign-in. */
  next: string;
  /** Surface auth errors to the host form. */
  onError: (message: string) => void;
  /** Only affects the fallback button (Google renders its own when active). */
  disabled?: boolean;
  /** Button copy — signup pages use `signup_with`. */
  label?: 'signin_with' | 'signup_with' | 'continue_with';
}

/** Generate a nonce: hashed (SHA-256 hex) for Google, raw for Supabase. */
async function makeNonce(): Promise<{ raw: string; hashed: string }> {
  const raw = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
  const hashBuffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  const hashed = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return { raw, hashed };
}

/**
 * Silence only Google Identity Services' benign FedCM rejection logs. When One
 * Tap runs without an eligible Google session (a signed-out visitor, or an
 * automated/preview browser), GIS emits
 * `[GSI_LOGGER]: FedCM get() rejects with NetworkError/AbortError` as a
 * console error even though sign-in degrades gracefully to the rendered button.
 * The SDK gives callers no way to disable this, so we drop exactly those lines
 * and forward every other console.error untouched — real errors (including other
 * GSI/config errors) still surface. Installed once, client-side only.
 */
let gsiLogFilterInstalled = false;
function installGsiLogFilter() {
  if (gsiLogFilterInstalled || typeof window === 'undefined') return;
  gsiLogFilterInstalled = true;
  const original = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    const benign = args.some(
      (a) =>
        typeof a === 'string' &&
        a.includes('[GSI_LOGGER]') &&
        a.includes('FedCM get() rejects')
    );
    if (!benign) original(...args);
  };
}

/**
 * Google sign-in that avoids the `*.supabase.co` address-bar flash.
 *
 * When `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is set it uses Google Identity Services
 * (the official rendered button) → `signInWithIdToken`, so Google returns the ID
 * token directly to this page and the browser never travels to supabase.co.
 *
 * When that env var is missing (e.g. before the console step is done) it falls
 * back to the classic redirect flow so Google sign-in keeps working — this
 * reintroduces the brief flash only until the client ID is configured.
 */
export function GoogleSignIn({ next, onError, disabled, label = 'continue_with' }: GoogleSignInProps) {
  const clientId = process.env['NEXT_PUBLIC_GOOGLE_CLIENT_ID'];
  // Open the two connections a sign-in needs before the reader presses anything: Google's
  // script and Supabase's token exchange. Here, not in the public layout, so the pages
  // without this button do not spend a slow phone's first second on them.
  if (clientId) {
    preconnect('https://accounts.google.com');
    // Fetched early but at LOW priority: see the note on the <Script> below.
    preload(GSI_SCRIPT, { as: 'script', fetchPriority: 'low' });
  }
  if (SUPABASE_ORIGIN) preconnect(SUPABASE_ORIGIN, { crossOrigin: 'anonymous' });
  const hydrated = useHydrated();
  const buttonRef = useRef<HTMLDivElement>(null);
  const rawNonceRef = useRef<string>('');
  const initializedRef = useRef(false);
  const apiRef = useRef<GoogleIdApi | null>(null);
  const lastWidthRef = useRef(0);
  const [scriptReady, setScriptReady] = useState(false);
  // True from the moment a Google credential arrives (One Tap or the button) until
  // the redirect fires — drives a "Signing you in…" state so the token-exchange
  // wait doesn't read as an idle sign-in page (the mobile "back to sign-in" gap).
  const [signingIn, setSigningIn] = useState(false);

  // Exchange Google's ID token with Supabase — no redirect to supabase.co.
  const handleCredential = useCallback(
    async (response: CredentialResponse) => {
      setSigningIn(true);
      const client = await loadSupabase().catch(() => null);
      if (!client) {
        setSigningIn(false);
        onError(CLIENT_LOAD_FAILED);
        return;
      }
      const supabase = client.createBrowserClient();
      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: 'google',
        token: response.credential,
        nonce: rawNonceRef.current,
      });
      if (error) {
        setSigningIn(false);
        onError(friendlyAuthError(error.message));
        return;
      }
      // Google sign-in creates the account on first use, so a NEW reader arrives here
      // too. An account created in the last two minutes is a sign-up; anything older
      // is a return. (Email sign-ups are `sign_up` in SignupForm.)
      const created = Date.parse(data.user?.created_at ?? '');
      const isNew = Date.now() - created < 120_000;
      // GA only; Meta's registration comes from the server (lib/metaPixel.ts).
      track(isNew ? 'sign_up' : 'login', { method: 'google' });
      // A fresh interactive login is never a confined recovery session — clear any
      // lingering marker (httpOnly, so it must be cleared server-side) before we
      // navigate, otherwise a stale marker would trap this login on the
      // password-set page. No-op when there is no marker.
      await fetch('/auth/recovery-done', { method: 'POST' }).catch(() => {});
      // Hard navigation (not router.push) so the just-written auth cookies are
      // sent with the request for `next`. A client-side transition can race
      // cookie propagation and momentarily bounce through /login before the new
      // session is visible to middleware — the "goes back to sign-in, then logs
      // in" delay. A full document load makes middleware see the session first try.
      window.location.assign(withTourMark(safeNextPath(next), window.location.hash));
    },
    [next, onError]
  );

  // Keep the latest handler + label in refs so the init effect can run exactly
  // once (when the GIS script is ready) rather than re-running on every parent
  // re-render — repeated re-initialization is what aborts in-flight FedCM
  // requests and produces the AbortError spam. Synced in an effect (not during
  // render) per the react-hooks/refs rule; runs before the init effect below.
  const handleCredentialRef = useRef(handleCredential);
  const labelRef = useRef(label);
  useEffect(() => {
    handleCredentialRef.current = handleCredential;
    labelRef.current = label;
  });

  /**
   * Draw (or REDRAW) Google's button at the container's current width.
   *
   * Google's rendered button takes a fixed pixel `width` and lives in a
   * cross-origin frame, so it cannot be styled and — crucially — it does not
   * reflow. The width was measured once at mount and never again, which broke
   * two ways, both reported by the owner and both reproduced:
   *
   *  1. Open the page wide, then narrow the window (or rotate a phone): the
   *     button keeps its original width. Measured 375px of button inside a 289px
   *     card at 375px viewport — it bled past both edges of the card.
   *  2. Below ~366px the old `Math.max(240, …)` floor was itself wider than the
   *     container (240 vs 234 at a 320px viewport), so it overflowed on a fresh
   *     load too.
   *
   * 200–400px is Google's own documented range for this option, so the floor is
   * theirs rather than one of ours that happens to be too big.
   *
   * ⚠️ This re-renders the BUTTON only. It never re-runs `initialize()` or
   * `prompt()` — repeated initialisation is what aborts in-flight FedCM requests
   * (see the effect below), and the callback, nonce and token exchange are
   * untouched by this.
   */
  const drawButton = useCallback(() => {
    const api = apiRef.current;
    const host = buttonRef.current;
    if (!api || !host) return;
    const measured = Math.floor(host.getBoundingClientRect().width) || 400;
    const width = Math.max(200, Math.min(measured, 400));
    // The guard that makes the ResizeObserver below safe: drawing a button also
    // changes the host's HEIGHT, which fires the observer again. Same width in,
    // nothing done, no loop.
    if (width === lastWidthRef.current) return;
    lastWidthRef.current = width;
    api.renderButton(host, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      text: labelRef.current,
      shape: 'pill',
      logo_alignment: 'center',
      width,
    });
  }, []);

  // Fallback only — classic redirect flow when no client ID is configured yet.
  const handleRedirectFallback = useCallback(async () => {
    const client = await loadSupabase().catch(() => null);
    if (!client) return onError(CLIENT_LOAD_FAILED);
    const { error } = await client.createBrowserClient().auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${getSiteURL()}/auth/callback?next=${encodeURIComponent(safeNextPath(next))}`,
      },
    });
    if (error) onError(friendlyAuthError(error.message));
  }, [next, onError]);

  useEffect(() => {
    if (!clientId) return;
    // Filter GIS's benign FedCM rejection logs before One Tap can emit any.
    installGsiLogFilter();
    if (!scriptReady || !buttonRef.current || !window.google || initializedRef.current) {
      return;
    }
    let cancelled = false;
    (async () => {
      const { raw, hashed } = await makeNonce();
      if (cancelled || initializedRef.current || !buttonRef.current || !window.google) return;
      initializedRef.current = true;
      rawNonceRef.current = raw;
      const api = window.google.accounts.id;
      api.initialize({
        client_id: clientId,
        // Stable wrapper reads the latest handler via ref, so parent re-renders
        // never re-initialize GIS (re-init is what aborts FedCM → AbortError).
        callback: (response) => handleCredentialRef.current(response),
        nonce: hashed,
        use_fedcm_for_prompt: true,
        cancel_on_tap_outside: true,
        // Enables Google's "upgraded" One Tap UX on Intelligent Tracking
        // Prevention browsers (Safari, incl. iOS), where One Tap is otherwise
        // suppressed. Non-FedCM browsers use this path; FedCM ones ignore it.
        itp_support: true,
      });
      apiRef.current = api;
      drawButton();
      // One Tap. Under FedCM (now mandatory) this rejects when there is no
      // eligible Google session; it degrades to the button above, and the benign
      // GSI_LOGGER line it emits is dropped by installGsiLogFilter().
      api.prompt();
    })();
    return () => {
      cancelled = true;
    };
  }, [clientId, scriptReady, drawButton]);

  // Redraw when the card changes width — a window resize, a phone rotating, or
  // the browser's own text-size zoom. Observing the CONTAINER rather than
  // listening for `resize` also catches the cases where the viewport is
  // unchanged but the column is not.
  useEffect(() => {
    const host = buttonRef.current;
    if (!clientId || !host || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => drawButton());
    ro.observe(host);
    return () => ro.disconnect();
  }, [clientId, drawButton]);

  // No client ID yet → safe fallback button (redirect flow, keeps sign-in live).
  if (!clientId) {
    return (
      <GoogleButton
        onClick={handleRedirectFallback}
        disabled={disabled}
        label={label === 'signup_with' ? 'Sign up with Google' : 'Continue with Google'}
      />
    );
  }

  return (
    <>
      {/* ⚠️ Added after hydration (2026-12-24). In the server's HTML, Next preloads it as
          a HIGH-priority file, and its 105 KB took the connection from our own stylesheet
          and fonts: on a slow phone the form itself appeared later. The low-priority
          `preload` above fetches the same file behind ours, because WAITING for React to
          ask for it drew Google's button 1.3 s later, and most readers join with Google. */}
      {hydrated && (
        <Script
          src={GSI_SCRIPT}
          strategy="afterInteractive"
          onReady={() => setScriptReady(true)}
        />
      )}
      {/* Google renders its official button into this container. It lives in a
          cross-origin iframe, so it can't be custom-styled — width is matched
          to the container for mobile (375px) responsiveness.
          ⚠️ A FIXED height (2026-12-23): while it loads, Google holds two buttons in here
          for a frame, and `min-h` let that push everything below down 36px and back. */}
      <div
        ref={buttonRef}
        data-google-button
        className={`justify-center h-[44px] ${signingIn ? 'hidden' : 'flex'}`}
        aria-busy={!scriptReady}
      />
      {signingIn && (
        <div
          role="status"
          className="flex items-center justify-center gap-2 min-h-[44px] text-[13px] font-medium text-[var(--text-secondary)]"
        >
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          Signing you in…
        </div>
      )}
    </>
  );
}

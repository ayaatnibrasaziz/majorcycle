'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AlertCircle } from 'lucide-react';
import { AuthCard } from '@/components/AuthCard';
import { AuthDivider } from '@/components/AuthDivider';
import { GoogleSignIn } from '@/components/GoogleSignIn';
import { AgreeToTerms } from '@/components/AgreeToTerms';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formErrorReason, track } from '@/lib/analytics';
import { CLIENT_LOAD_FAILED, loadSupabase, useWarmSupabase } from '@/lib/supabase/later';
import { friendlyAuthError } from '@/lib/authErrors';
import { safeNextPath, withTourMark } from '@/lib/url';
import { adoptEarlyInput, useHydrated } from '@/lib/useHydrated';
import { CHECKING_LABEL, useCaptcha } from '@/components/Turnstile';

/**
 * Why the sign-in page explains a dead link.
 *
 * `/auth/callback` and `/auth/confirm` both answer an invalid, expired or
 * already-used token with `?error=…`, and until 2026-08-12 nothing read it. The
 * app worked out the diagnosis and threw it away, leaving the reader on a blank
 * sign-in form with no idea why they were sent there. The likeliest real case is
 * a reset link clicked twice, or one clicked after it aged out — and Supabase
 * documents a third: link PREFETCHING, where a corporate mail scanner follows the
 * link before the human does and burns the one-time token. That reader did
 * nothing wrong and, with no message, has no way to know a retry would work.
 *
 * ⚠️ ALLOW-LISTED, and the provider's own words are NEVER rendered. Both the
 * query string and the hash are attacker-supplied: anyone can send a target
 * `…/login#error_description=Your+account+is+locked,+call+1-800-…` and, if we
 * echoed it, put their sentence on our sign-in page in our own error styling.
 * React escapes the markup, so this is not XSS — it is worse in the way that
 * matters, because the result looks completely legitimate. So a code is matched
 * against a fixed set and OUR sentence is shown. One sentence for every code:
 * the reader does not care which exchange failed, and the remedy is the same.
 *
 * ⚠️ The HASH is read as well as the query string, per Supabase's documented
 * error handling: GoTrue returns failures as URL fragments, which are never sent
 * to the server — so middleware and route handlers cannot see them and only a
 * client component can. Our own routes use the query string; the hash covers a
 * Supabase-side failure that never reached them, and browsers carry a fragment
 * across a redirect, so both can arrive on the same URL.
 */
const LINK_FAILURE_MESSAGE =
  'That link has expired or has already been used. Enter your email to get a new one.';

const LINK_FAILURE_CODES = new Set([
  // Ours, in the query string.
  'auth_callback_failed', // app/auth/callback/route.ts — OAuth code exchange
  'auth_confirm_failed', // app/auth/confirm/route.ts — email token_hash
  // Supabase's, in the hash.
  'otp_expired', // the emailed token aged out
  'access_denied', // already used, or consent refused at the provider
]);

function linkFailure(code: string | null | undefined): string | null {
  return code && LINK_FAILURE_CODES.has(code) ? LINK_FAILURE_MESSAGE : null;
}

/**
 * The URL fragment, read as an external store.
 *
 * `useSyncExternalStore` rather than `useEffect` + `setState`: the fragment is a
 * browser value that does not exist during server rendering, and React's own
 * lint rule rejects a synchronous setState in an effect (cascading renders).
 * This is the API for the job — and the server snapshot being empty is not a
 * workaround, it is the literal truth: a fragment is never transmitted to the
 * server, which is the whole reason this has to be read on the client.
 */
const subscribeToHash = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
};
const readHash = () => window.location.hash;
const noHashOnTheServer = () => '';

export function LoginForm() {
  const searchParams = useSearchParams();
  const next = safeNextPath(searchParams.get('next'));

  // Button stays disabled until React owns the form — see lib/useHydrated.ts.
  const hydrated = useHydrated();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const captcha = useCaptcha('login');
  useWarmSupabase();
  const hash =useSyncExternalStore(subscribeToHash, readHash, noHashOnTheServer);
  const hashParams = new URLSearchParams(hash.replace(/^#/, ''));
  const hashFailure = linkFailure(
    hashParams.get('error_code') ?? hashParams.get('error'),
  );

  // A real sign-in error outranks the link notice: once you have tried, what
  // happened just now matters more than how you arrived.
  const notice = error ?? linkFailure(searchParams.get('error')) ?? hashFailure;

  async function handleEmailLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    // The human check may still be running; the button says so while it does.
    const checked = await captcha.take();
    if (!checked) {
      setLoading(false);
      return;
    }
    const client = await loadSupabase().catch(() => null);
    if (!client) {
      setError(CLIENT_LOAD_FAILED);
      setLoading(false);
      return;
    }
    const supabase = client.createBrowserClient();
    const { error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
      options: checked,
    });
    if (authError) {
      // The token is spent; a retry needs a fresh one. ⚠️ ONLY on failure: on
      // success the reader is leaving, and a fresh check started while the next
      // page loads is one Cloudflare may draw on screen — the owner saw its box
      // appear under a sign-in that had already worked (2026-09-25).
      captcha.renew();
      const message = friendlyAuthError(authError.message);
      setError(message);
      track('form_error', { form: 'login', reason: formErrorReason(message) });
      setLoading(false);
    } else {
      track('login', { method: 'email' });
      // Clear any lingering recovery-confinement marker (httpOnly → server-side)
      // so a stale marker can't trap this fresh login on the password-set page.
      await fetch('/auth/recovery-done', { method: 'POST' }).catch(() => {});
      // Hard navigation (not router.push) so the freshly-set auth cookies are
      // sent with the request for `next`; a client transition can race cookie
      // propagation and bounce through /login before the session is visible.
      window.location.assign(withTourMark(next, window.location.hash));
    }
  }

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to continue to your terminal."
    >
      <form onSubmit={handleEmailLogin} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            ref={adoptEarlyInput(email, setEmail)}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            ref={adoptEarlyInput(password, setPassword)}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
          <div className="flex justify-end">
            <Link
              href="/reset-password"
              className="text-[11.5px] font-semibold text-[var(--brand-mid)] hover:text-[var(--brand-deep)] transition-colors"
            >
              Forgot password?
            </Link>
          </div>
        </div>

        {notice && (
          <div
            role="alert"
            className="flex items-start gap-2 text-[12px] text-[var(--status-danger-ink)] bg-[var(--status-danger-tint)] border border-[var(--status-danger-tint-strong)] rounded-[var(--radius-sm)] px-3 py-2.5"
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-px" />
            <span className="leading-relaxed">{notice}</span>
          </div>
        )}

        <Button
          type="submit"
          size="lg"
          disabled={loading || !hydrated || captcha.failed}
          className="w-full mt-5"
        >
          {captcha.waiting ? CHECKING_LABEL : loading ? 'Signing in…' : 'Sign in'}
        </Button>

        {/* ⚠️ BELOW the button: when Cloudflare does draw its box, it must not push the
            button away from a finger already on its way (2026-12-23). The two margins
            keep the form exactly as it was while there is nothing to draw. */}
        <div className="-mb-4">{captcha.widget}</div>
      </form>

      <AuthDivider />

      <GoogleSignIn next={next} onError={setError} disabled={loading} label="continue_with" />

      <AgreeToTerms action="continuing" />
      {/* No "New to MajorCycle?" line since Stage 7: the header's "Sign up free" does it. */}
    </AuthCard>
  );
}

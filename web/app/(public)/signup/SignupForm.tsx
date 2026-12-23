'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, Mail, ExternalLink, UserCheck } from 'lucide-react';
import { FeatureTick } from '@/components/FeatureTick';
import { AuthCard } from '@/components/AuthCard';
import { AuthDivider } from '@/components/AuthDivider';
import { GoogleSignIn } from '@/components/GoogleSignIn';
import { AgreeToTerms } from '@/components/AgreeToTerms';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formErrorReason, track } from '@/lib/analytics';
import { CLIENT_LOAD_FAILED, loadSupabase, useWarmSupabase } from '@/lib/supabase/later';
import {
  friendlyAuthError,
  signUpErrorIsExistingAccount,
  signUpFoundExistingAccount,
  LEAKED_PASSWORD_MESSAGE,
} from '@/lib/authErrors';
import { useLeakedPassword } from '@/lib/leakedPassword';
import { suggestPassword } from '@/lib/suggestPassword';
import { POST_AUTH_HOME, getSiteURL, safeNextPath } from '@/lib/url';
import { adoptEarlyInput, useHydrated } from '@/lib/useHydrated';
import { CHECKING_LABEL, useCaptcha } from '@/components/Turnstile';
import { RESEND_COOLDOWN_S, elsewhereFolders, inboxFor, inboxProvider } from '@/lib/emailInbox';
import { FREE_SCREENER_RUNS } from '@/lib/freeRuns';

// Signing up has never actually started a trial — `supabase.auth.signUp` just
// creates the account, and the 7-day trial begins at checkout, where the card is
// taken (decision #19). The old copy here promised a trial anyway, which is now
// plainly wrong: a new account lands on the FREE tier. These lines describe what
// creating an account really gets you, and the trial is offered separately.
//
// Each bullet describes the FREE ACCOUNT only. The trial is deliberately not
// mentioned here: putting "no card required" and "7-day free trial" in one breath
// reads as "the trial needs no card", which is the opposite of decision #19 (card
// upfront, charged on day 7). The trial gets its own separated note below, where the
// card requirement is stated in the same sentence and can't be detached from it.
//
// "Yours to keep free — no card, no expiry" left the list in Stage 7 (the subtitle
// says it); the free screens joined it, because they are true and the reason to sign up.
const freeFeatures = [
  'Browse every US, Australian and Canadian stock we cover',
  'Full price history, cycle chart and company financials',
  `${['No', 'One', 'Two', 'Three', 'Four', 'Five'][FREE_SCREENER_RUNS] ?? FREE_SCREENER_RUNS} free screens to try the screener`,
];

export function SignupForm() {
  // Where to land after signing up: straight away when Supabase signs the reader in
  // ("Confirm email" off), or after the confirmation link (on). Signup previously dropped
  // this on the floor and always went to /stocks, which is why someone who arrived
  // from "Start 7-day free trial" on /pricing was bounced back to a page telling them
  // to create the account they'd just created (F3 Step 10, owner-reported).
  // `safeNextPath` is the same open-redirect guard the login form uses.
  const searchParams = useSearchParams();
  const next = safeNextPath(searchParams.get('next'));
  // Arrived by clicking "Start 7-day free trial" while signed out. Without saying so,
  // landing on a page headed "Create your free account" reads as the button having
  // failed — the reader asked for a trial and appears to have been given something
  // else. The trial genuinely needs an account first (checkout is session-gated), so
  // the honest fix is to name this as step one rather than to hide it.
  //
  // /account is where that button now points: /pricing is the signed-out shop window
  // and redirects a signed-in reader away, so it can't be a post-signup destination.
  const startingTrial = next.startsWith('/account');

  // Button stays disabled until React owns the form — see lib/useHydrated.ts.
  const hydrated = useHydrated();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // We filled the box (lib/suggestPassword.ts), so it is shown: they have to keep it.
  const [suggested, setSuggested] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  // The address already has an account: Supabase sent nothing (see authErrors.ts).
  const [existing, setExisting] = useState(false);
  // Told while still on the box, not after pressing the button (lib/leakedPassword.ts).
  const leak = useLeakedPassword(password, suggested, () =>
    track('form_error', { form: 'signup', reason: 'password_leaked_early' }),
  );
  const captcha = useCaptcha('signup');
  useWarmSupabase();
  // The "Check your email" screen's own human check: the sign-up token is spent, and
  // Supabase asks for a fresh one on a resend too (architecture.md §7.6).
  const resendCaptcha = useCaptcha('resend');
  const [cooldown, setCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const [resendNote, setResendNote] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  // One tick a second while a cooldown runs; nothing at all otherwise.
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  const redirectTo = `${getSiteURL()}/auth/callback?next=${encodeURIComponent(next)}`;

  async function handleResend() {
    setResending(true);
    setResendError(null);
    setResendNote(null);
    const client = await loadSupabase().catch(() => null);
    if (!client) {
      setResending(false);
      setResendError(CLIENT_LOAD_FAILED);
      return;
    }
    const supabase = client.createBrowserClient();
    const { error: resendErr } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: redirectTo, ...resendCaptcha.options },
    });
    // Spent either way; the next press needs a fresh token.
    resendCaptcha.renew();
    setResending(false);
    if (resendErr) {
      const message = friendlyAuthError(resendErr.message);
      setResendError(message);
      track('form_error', { form: 'resend_confirmation', reason: formErrorReason(message) });
      track('check_email', { step: 'resend_failed', provider: inboxProvider(email) });
      return;
    }
    track('check_email', { step: 'resend', provider: inboxProvider(email) });
    setResendNote('Sent again. It can take a minute to arrive.');
    setCooldown(RESEND_COOLDOWN_S);
  }

  /** Back to the form with the address kept, to correct a typo and sign up again. */
  function changeAddress() {
    track('check_email', { step: 'change_address', provider: inboxProvider(email) });
    captcha.renew();
    setPassword('');
    setSuggested(false);
    // The successful submit left the form "loading"; going back must re-arm it.
    setLoading(false);
    setResendNote(null);
    setResendError(null);
    setSent(false);
  }

  function fillSuggestion() {
    setPassword(suggestPassword());
    setSuggested(true);
    setError(null);
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      track('form_error', { form: 'signup', reason: 'password_too_short' });
      return;
    }
    // Supabase would refuse it. The note under the box already says why; take them there.
    if (leak.leaked) {
      setError(null);
      document.getElementById('password')?.focus();
      return;
    }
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
    const { data, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectTo,
        ...checked,
      },
    });
    // The address already has an account. Supabase says so in one of two ways, by
    // whether "Confirm email" is on: an empty identity list (on) or an error (off).
    // Both reach the same screen; neither made an account or sent an email.
    const foundExisting = authError
      ? signUpErrorIsExistingAccount(authError)
      : signUpFoundExistingAccount(data.user ?? client.takeSignUpReplyUser());
    if (foundExisting) {
      captcha.renew();
      setPassword('');
      setLoading(false);
      track('form_error', { form: 'signup', reason: 'account_exists' });
      setExisting(true);
      window.scrollTo({ top: 0 });
    } else if (authError) {
      // The token is spent; a retry needs a fresh one. Only on failure — on
      // success the form is replaced (see LoginForm for why that matters).
      captcha.renew();
      const message = friendlyAuthError(authError.message);
      setError(
        message === LEAKED_PASSWORD_MESSAGE
          ? `${message} Or tap “Suggest a password” above.`
          : message,
      );
      track('form_error', { form: 'signup', reason: formErrorReason(message) });
      setLoading(false);
    } else if (data.session) {
      // "Confirm email" is OFF (owner, 2026-12-19): Supabase signed them in with the
      // account. Straight in, like a Google sign-up — the first-login window and the
      // tour open on arrival. GA only; Meta hears the registration from the server
      // when they press Continue on that window (lib/metaPixel.ts, metaEventFor).
      // The button stays "Creating account…" (loading) until the page changes.
      track('sign_up', { method: 'email' });
      // Same as a password sign-in: a stale recovery marker must not trap a fresh
      // session on the set-a-password page (LoginForm).
      await fetch('/auth/recovery-done', { method: 'POST' }).catch(() => {});
      // Hard navigation so the new auth cookies go with the request (LoginForm).
      window.location.assign(next);
    } else {
      // No session: "Confirm email" is ON, and the link is on its way. This screen is
      // kept on purpose while the setting is off, so switching it back on is safe.
      // GA only. Meta hears the registration from the server at the first completed
      // sign-in, never at the form (lib/metaPixel.ts, metaEventFor).
      track('sign_up', { method: 'email' });
      track('check_email', { step: 'shown', provider: inboxProvider(email) });
      // The email just went out; Supabase refuses another inside a minute.
      setCooldown(RESEND_COOLDOWN_S);
      setSent(true);
      // The form is taller than this screen: on a phone the reader would otherwise
      // land part-way down, below the "Check your email" heading.
      window.scrollTo({ top: 0 });
    }
  }

  if (existing) {
    const loginHref = next === POST_AUTH_HOME ? '/login' : `/login?next=${encodeURIComponent(next)}`;
    return (
      <AuthCard title="You already have an account">
        <div
          data-testid="account-exists"
          data-cta-place="account_exists"
          className="bg-gradient-to-br from-white to-[var(--brand-light)] border border-[var(--brand-light-border)] rounded-[var(--radius)] p-6 text-center"
        >
          <div className="w-14 h-14 mx-auto rounded-full bg-white shadow-[var(--shadow-md)] flex items-center justify-center mb-4">
            <UserCheck className="w-7 h-7 text-[var(--brand-mid)]" strokeWidth={2} aria-hidden />
          </div>
          <p className="text-[14px] text-[var(--text-primary)] leading-relaxed">
            There&apos;s already a MajorCycle account for{' '}
            <strong className="text-[var(--brand-deep)] break-words">{email}</strong>, so we
            didn&apos;t send an email.
          </p>
          <Button asChild variant="primary" size="lg" className="mt-4 w-full">
            <Link href={loginHref}>Sign in instead</Link>
          </Button>
        </div>

        <ul className="mt-5 list-disc pl-5 text-[12.5px] leading-relaxed text-[var(--text-secondary)] space-y-1">
          <li>
            Joined with Google? Sign in with <strong className="text-[var(--text-primary)]">Continue with Google</strong>.
          </li>
          <li>
            Forgotten your password?{' '}
            <Link href="/reset-password" className="font-semibold text-[var(--brand-mid)] hover:text-[var(--brand-deep)]">
              Reset it
            </Link>
            .
          </li>
        </ul>

        <p className="mt-5 pt-6 border-t border-[var(--border)] text-center text-[13px] text-[var(--text-secondary)]">
          Meant a different email?{' '}
          <button
            type="button"
            onClick={() => setExisting(false)}
            className="font-semibold text-[var(--brand-mid)] hover:text-[var(--brand-deep)] transition-colors"
          >
            Use another address
          </button>
        </p>
      </AuthCard>
    );
  }

  if (sent) {
    // Owner-approved design, 2026-12-03 (reference/qa-philippines/design-2026-12-03.html):
    // a button straight to the inbox for the big providers, and for EVERY address the
    // sender, the subject, where else to look, a resend and a way to fix a typo.
    const inbox = inboxFor(email);
    const waiting = cooldown > 0;
    return (
      <AuthCard title="Check your email">
        <div
          data-cta-place="check_email"
          className="bg-gradient-to-br from-white to-[var(--brand-light)] border border-[var(--brand-light-border)] rounded-[var(--radius)] p-6 text-center"
        >
          <div className="w-14 h-14 mx-auto rounded-full bg-white shadow-[var(--shadow-md)] flex items-center justify-center mb-4">
            <Mail className="w-7 h-7 text-[var(--brand-mid)]" strokeWidth={2} />
          </div>
          <p className="text-[14px] text-[var(--text-primary)] leading-relaxed">
            We sent a confirmation link to{' '}
            <strong className="text-[var(--brand-deep)] break-words">{email}</strong>.
          </p>
          <p className="text-[12.5px] text-[var(--text-secondary)] mt-2 leading-relaxed">
            {startingTrial
              ? 'Tap it and we’ll take you straight back to start your 7-day free trial.'
              : inbox
                ? 'Tap it and you’re in.'
                : 'Open your email app and tap the link.'}
          </p>
          {inbox && (
            <Button asChild variant="primary" size="lg" className="mt-4 w-full">
              <a
                href={inbox.url}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="open-inbox"
                onClick={() => track('check_email', { step: 'open_inbox', provider: inbox.id })}
              >
                {inbox.label}
                <ExternalLink className="h-4 w-4" aria-hidden />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </Button>
          )}
        </div>

        <ol className="mt-5 list-decimal pl-5 text-[12.5px] leading-relaxed text-[var(--text-secondary)] space-y-1">
          <li>
            It&apos;s from <strong className="text-[var(--text-primary)]">MajorCycle</strong>, with the subject
            &ldquo;Confirm your MajorCycle email&rdquo;.
          </li>
          <li>
            Not there in a minute? Check{' '}
            <strong className="text-[var(--text-primary)]">{elsewhereFolders(inbox)}</strong>.
          </li>
        </ol>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[13px]">
          <button
            type="button"
            onClick={handleResend}
            disabled={waiting || resending || !resendCaptcha.ready}
            className="font-semibold text-[var(--brand-mid)] hover:text-[var(--brand-deep)] disabled:cursor-not-allowed disabled:text-[var(--text-muted)] transition-colors"
          >
            {resending
              ? 'Sending…'
              : waiting
                ? `Resend the email (in ${cooldown}s)`
                : 'Resend the email'}
          </button>
          <button
            type="button"
            onClick={changeAddress}
            className="font-semibold text-[var(--brand-mid)] hover:text-[var(--brand-deep)] transition-colors"
          >
            Wrong address?
          </button>
        </div>
        {resendCaptcha.widget}
        <div aria-live="polite" className="mt-2 min-h-[18px] text-[12.5px]">
          {resendNote && <p className="text-[var(--status-success-ink)]">{resendNote}</p>}
          {resendError && (
            <p className="flex items-start gap-1.5 text-[var(--status-danger-ink)]">
              <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden />
              {resendError}
            </p>
          )}
        </div>
        {/* No "Already confirmed? Sign in" since Stage 7: Sign in is in the header. */}
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title={startingTrial ? 'First, create your account' : 'Create your free account'}
      // The trial line names the card in the same sentence (decision #19): the
      // approved drawing said only "No card needed yet", which read beside "7-day
      // free trial" says the trial needs no card.
      subtitle={
        startingTrial
          ? 'Step 1 of 2 — no card needed here. Your 7-day free trial comes next: that step does ask for a card, and nothing is charged until day 7.'
          : 'Free to keep. No card needed.'
      }
    >
      <form onSubmit={handleSignup} className="flex flex-col gap-4">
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
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="password">Password</Label>
            <button
              type="button"
              onClick={fillSuggestion}
              disabled={loading || !hydrated}
              className="-my-3 py-3 text-[12.5px] font-semibold leading-none text-[var(--brand-mid)] hover:text-[var(--brand-deep)] transition-colors"
            >
              Suggest a password
            </button>
          </div>
          <Input
            id="password"
            // Hidden again while it sends, so a password manager offers to save it.
            type={suggested && !loading ? 'text' : 'password'}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={leak.leaked || undefined}
            aria-describedby="password-note"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            ref={adoptEarlyInput(password, setPassword)}
            onChange={(e) => {
              setPassword(e.target.value);
              // Emptied to type their own: back to a hidden box.
              if (e.target.value === '') setSuggested(false);
            }}
            onBlur={leak.checkNow}
            placeholder="Minimum 8 characters"
          />
          {/* ⚠️ Always two lines tall: this text changes a moment after the reader leaves
              the box, when their finger may already be on its way to the button below. */}
          <p
            id="password-note"
            role="status"
            className={`min-h-[39px] text-[12px] leading-relaxed ${leak.leaked ? 'text-[var(--status-danger-ink)]' : 'text-[var(--text-secondary)]'}`}
          >
            {suggested ? (
              'Save this password: you need it to sign in next time.'
            ) : leak.leaked ? (
              <>
                This password is on a public leak list.{' '}
                <button
                  type="button"
                  onClick={fillSuggestion}
                  className="-my-3 py-3 font-semibold text-[var(--brand-mid)] hover:text-[var(--brand-deep)] transition-colors"
                >
                  Use a strong one
                </button>
              </>
            ) : (
              'Pick one you don’t use on other sites.'
            )}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 text-[12px] text-[var(--status-danger-ink)] bg-[var(--status-danger-tint)] border border-[var(--status-danger-tint-strong)] rounded-[var(--radius-sm)] px-3 py-2.5"
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-px" />
            <span className="leading-relaxed">{error}</span>
          </div>
        )}

        <Button
          type="submit"
          size="lg"
          disabled={loading || !hydrated || captcha.failed}
          className="w-full"
        >
          {captcha.waiting ? CHECKING_LABEL : loading ? 'Creating account…' : 'Create free account'}
        </Button>

        {/* ⚠️ BELOW the button: when Cloudflare does draw its box, it must not push the
            button away from a finger already on its way (2026-12-23). The two margins
            keep the form exactly as it was while there is nothing to draw. */}
        <div className="-mb-4">{captcha.widget}</div>
      </form>

      <AuthDivider />

      <GoogleSignIn next={next} onError={setError} disabled={loading} label="signup_with" />

      <AgreeToTerms action="creating an account" />

      {/* Simplify plan, Stage 7 (owner-approved 10 Dec): the form comes first — it is
          what the reader came to do — and what the free account includes sits under
          it. A reader starting the trial sees neither: they are buying, and the
          subtitle already names step 1 of 2. No "Already have an account?" line: the
          header's Sign in does that job. */}
      {!startingTrial && (
        <div className="mt-6 rounded-[var(--radius)] border border-[var(--brand-light-border)] bg-gradient-to-br from-white to-[var(--brand-light)] px-4 py-3.5">
          <p className="text-[11px] font-bold uppercase tracking-[0.5px] text-[var(--brand-deep)]">
            Free with your account
          </p>
          <ul className="mt-2.5 flex flex-col gap-2">
            {freeFeatures.map((line) => (
              <li key={line} className="flex items-start gap-2.5 text-[12.5px] text-[var(--text-secondary)] leading-snug">
                <FeatureTick />
                {line}
              </li>
            ))}
          </ul>
          {/* Kept apart from the list on purpose: the trial is a separate, later choice
              with a different requirement, and the card is named in the same sentence —
              a reader who takes only half of this must still take a true half. */}
          <p className="mt-3 text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
            Ratings, the scorecard and the full screener are paid. A 7-day free trial asks
            for a card and charges nothing until day 7.{' '}
            <Link href="/pricing" className="whitespace-nowrap font-semibold text-[var(--brand-mid)] underline underline-offset-2">
              See what&apos;s included
            </Link>
            .
          </p>
        </div>
      )}
    </AuthCard>
  );
}

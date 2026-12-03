'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, Mail, Check, Sparkles, ExternalLink, UserCheck } from 'lucide-react';
import { AuthCard } from '@/components/AuthCard';
import { AuthDivider } from '@/components/AuthDivider';
import { GoogleSignIn } from '@/components/GoogleSignIn';
import { AgreeToTerms } from '@/components/AgreeToTerms';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formErrorReason, track } from '@/lib/analytics';
import { createBrowserClient, takeSignUpReplyUser } from '@/lib/supabase/client';
import { friendlyAuthError, signUpFoundExistingAccount } from '@/lib/authErrors';
import { getSiteURL, safeNextPath } from '@/lib/url';
import { adoptEarlyInput, useHydrated } from '@/lib/useHydrated';
import { useCaptcha } from '@/components/Turnstile';
import { RESEND_COOLDOWN_S, elsewhereFolders, inboxFor, inboxProvider } from '@/lib/emailInbox';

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
const freeFeatures = [
  'Browse every US, Australian and Canadian stock we cover',
  'Full price history, cycle chart and company financials',
  'Yours to keep free — no card, no expiry',
];

export function SignupForm() {
  // Where to land AFTER the confirmation email is clicked. Signup previously dropped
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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  // The address already has an account: Supabase sent nothing (see authErrors.ts).
  const [existing, setExisting] = useState(false);
  const captcha = useCaptcha('signup');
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
    const supabase = createBrowserClient();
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
    // The successful submit left the form "loading"; going back must re-arm it.
    setLoading(false);
    setResendNote(null);
    setResendError(null);
    setSent(false);
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      track('form_error', { form: 'signup', reason: 'password_too_short' });
      return;
    }
    setLoading(true);
    setError(null);
    const supabase = createBrowserClient();
    const { data, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectTo,
        ...captcha.options,
      },
    });
    if (authError) {
      // The token is spent; a retry needs a fresh one. Only on failure — on
      // success the form is replaced (see LoginForm for why that matters).
      captcha.renew();
      const message = friendlyAuthError(authError.message);
      setError(message);
      track('form_error', { form: 'signup', reason: formErrorReason(message) });
      setLoading(false);
    } else if (signUpFoundExistingAccount(data.user ?? takeSignUpReplyUser())) {
      // No account was made and no email went out. Say so, and point to sign-in.
      captcha.renew();
      setPassword('');
      setLoading(false);
      track('form_error', { form: 'signup', reason: 'account_exists' });
      setExisting(true);
      window.scrollTo({ top: 0 });
    } else {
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
    const loginHref = next === '/stocks' ? '/login' : `/login?next=${encodeURIComponent(next)}`;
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

        <p className="mt-5 pt-6 border-t border-[var(--border)] text-center text-[13px] text-[var(--text-secondary)]">
          Already confirmed?{' '}
          <Link href="/login" className="text-[var(--brand-mid)] font-semibold hover:text-[var(--brand-deep)] transition-colors">
            Sign in
          </Link>
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title={startingTrial ? 'First, create your account' : 'Create your free account'}
      subtitle={
        startingTrial
          ? 'Step 1 of 2 — your 7-day free trial starts right after this. No card needed yet.'
          : 'Free to sign up and free to keep. No card needed.'
      }
    >
      {startingTrial && (
        <div className="mb-5 flex gap-2.5 rounded-[var(--radius-sm)] border border-[var(--brand-light-border)] bg-[var(--brand-light)] px-3.5 py-3">
          <Sparkles
            className="mt-[2px] h-[15px] w-[15px] flex-shrink-0 text-[var(--brand-mid)]"
            strokeWidth={2}
            aria-hidden
          />
          <p className="text-[12.5px] leading-relaxed text-[var(--brand-deep)]">
            {/* Deliberately not "once you confirm your email": Google sign-up has no
                confirmation step — it signs you straight in and lands you back here.
                One line has to be true for both providers. */}
            Your trial is waiting. We just need an account to attach it to — as soon as
            it&apos;s ready we&apos;ll take you straight back to start it.
          </p>
        </div>
      )}

      {/* Free-tier value props — matches reference briefing-card aesthetic */}
      <div className="mb-6 bg-gradient-to-br from-white to-[var(--brand-light)] border border-[var(--brand-light-border)] rounded-[var(--radius)] px-4 py-3.5">
        <ul className="flex flex-col gap-2">
          {freeFeatures.map((line) => (
            <li key={line} className="flex items-start gap-2.5 text-[12.5px] text-[var(--text-secondary)] leading-snug">
              <span className="mt-[2px] w-[15px] h-[15px] rounded-full bg-[var(--status-success)] flex items-center justify-center flex-shrink-0">
                <Check className="w-[10px] h-[10px] text-white" strokeWidth={3.5} />
              </span>
              {line}
            </li>
          ))}
        </ul>
      </div>

      {/* Kept OUT of the free-tier list on purpose. The trial is a separate, later
          choice with a different requirement, and the card must be named in the same
          sentence — a reader who takes only half of this must still take a true half.
          Which is also why it is --text-secondary rather than --text-muted (2.97:1)
          from Layer G on: the sentence that stops someone misreading "free account"
          as "free trial, card required" cannot be the faintest text on the page. */}
      <p className="-mt-3 mb-6 text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
        Our ratings, scorecard and screener are paid. When you want them, you can start
        a 7-day free trial from your account — that step does ask for a card, and
        nothing is charged until day 7.{' '}
        <Link
          href="/pricing"
          className="font-semibold text-[var(--brand-mid)] underline underline-offset-2"
        >
          See what&apos;s included
        </Link>
        .
      </p>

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
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            ref={adoptEarlyInput(password, setPassword)}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 8 characters"
          />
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

        {captcha.widget}

        <Button
          type="submit"
          size="lg"
          disabled={loading || !hydrated || !captcha.ready}
          className="w-full mt-1"
        >
          {loading ? 'Creating account…' : 'Create free account'}
        </Button>
      </form>

      <AuthDivider />

      <GoogleSignIn next={next} onError={setError} disabled={loading} label="signup_with" />

      <AgreeToTerms action="creating an account" />

      <p className="mt-7 pt-6 border-t border-[var(--border)] text-center text-[13px] text-[var(--text-secondary)]">
        Already have an account?{' '}
        <Link href="/login" className="text-[var(--brand-mid)] font-semibold hover:text-[var(--brand-deep)] transition-colors">
          Sign in
        </Link>
      </p>
    </AuthCard>
  );
}

'use client';

import { useState } from 'react';
import { AlertCircle, KeyRound } from 'lucide-react';
import { AuthCard } from '@/components/AuthCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CLIENT_LOAD_FAILED, loadSupabase, useWarmSupabase } from '@/lib/supabase/later';
import { friendlyAuthError } from '@/lib/authErrors';
import { getSiteURL } from '@/lib/url';
import { adoptEarlyInput, useHydrated } from '@/lib/useHydrated';
import { CHECKING_LABEL, useCaptcha } from '@/components/Turnstile';

export function ResetPasswordForm() {
  // Button stays disabled until React owns the form — see lib/useHydrated.ts.
  const hydrated = useHydrated();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const captcha = useCaptcha('reset_password');
  useWarmSupabase();

  async function handleReset(e: React.FormEvent) {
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
    const { error: authError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${getSiteURL()}/auth/callback?next=/account/update-password`,
      ...checked,
    });
    if (authError) {
      // The token is spent; a retry needs a fresh one. Only on failure — on
      // success the form is replaced (see LoginForm for why that matters).
      captcha.renew();
      setError(friendlyAuthError(authError.message));
      setLoading(false);
    } else {
      setSent(true);
    }
  }

  if (sent) {
    return (
      <AuthCard title="Check your email">
        <div className="bg-gradient-to-br from-white to-[var(--brand-light)] border border-[var(--brand-light-border)] rounded-[var(--radius)] p-6 text-center">
          <div className="w-14 h-14 mx-auto rounded-full bg-white shadow-[var(--shadow-md)] flex items-center justify-center mb-4">
            <KeyRound className="w-7 h-7 text-[var(--brand-mid)]" strokeWidth={2} />
          </div>
          <p className="text-[14px] text-[var(--text-primary)] leading-relaxed">
            We sent a password reset link to{' '}
            <strong className="text-[var(--brand-deep)]">{email}</strong>.
          </p>
          <p className="text-[12.5px] text-[var(--text-secondary)] mt-2 leading-relaxed">
            Check your inbox and follow the link to set a new password.
          </p>
        </div>
        {/* No "Back to sign in" since Stage 7: Sign in is in the header. */}
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Reset your password"
      subtitle="Enter your email and we'll send a secure reset link."
    >
      <form onSubmit={handleReset} className="flex flex-col gap-4">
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
          className="w-full mt-5"
        >
          {captcha.waiting ? CHECKING_LABEL : loading ? 'Sending…' : 'Send reset link'}
        </Button>

        {/* ⚠️ BELOW the button: when Cloudflare does draw its box, it must not push the
            button away from a finger already on its way (2026-12-23). The two margins
            keep the form exactly as it was while there is nothing to draw. */}
        <div className="-mb-4">{captcha.widget}</div>
      </form>

    </AuthCard>
  );
}

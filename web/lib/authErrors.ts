/**
 * Maps raw Supabase Auth error messages to friendly, on-brand copy.
 *
 * Unknown messages pass through unchanged so we never hide a real error from
 * the user (or from ourselves during debugging). Keep the matches loose — the
 * upstream wording occasionally changes between Supabase releases.
 */
/**
 * Supabase refused the request at the human check (lib/turnstile.ts), not on its
 * merits. Its wording, verbatim from the auth server's source:
 * "captcha protection: request disallowed (no captcha_token found)" and
 * "captcha protection: request disallowed (<cloudflare error codes>)".
 */
export function isCaptchaError(message: string): boolean {
  return message.toLowerCase().includes('captcha protection');
}

/** Its own name because the sign-up form adds a way out of it (lib/suggestPassword.ts). */
export const LEAKED_PASSWORD_MESSAGE =
  'That password is on a public list of leaked passwords, so it is easy to guess. Please use a different one.';

export function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();

  // First: a refused check must never read as a wrong password or a bad email.
  if (isCaptchaError(message)) {
    return "Our quick security check didn't go through. Please wait a moment and try again.";
  }
  if (m.includes('invalid login credentials')) {
    return "That email or password doesn't match our records.";
  }
  // Since "Confirm email" went OFF (2026-12-19) no link is coming, and Supabase still
  // refuses an account made before the switch that never confirmed (measured: 400
  // email_not_confirmed). Signing UP again with the same address is what works — it
  // signs them straight in and confirms the account (measured), and with the switch
  // back ON it sends a fresh link instead. So the message names that, either way.
  if (m.includes('email not confirmed')) {
    return 'This email was never confirmed. Sign up again with the same email to finish — you’ll go straight in.';
  }
  // ⚠️ "already BEEN registered" is a different string from "already registered"
  // and does not contain it. Supabase sends both wordings depending on the call
  // and the release, and only one of them was matched until 2026-08-12 — so a
  // reader who signed up twice was shown raw GoTrue English. Found by
  // e2e/auth-contracts.spec.ts, which drives this function over the real
  // upstream messages rather than over the phrases it was written against.
  if (
    m.includes('already registered') ||
    m.includes('already been registered') ||
    m.includes('already exists')
  ) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  // ⚠️ The 60-second cooldown — by far the most likely limit a real person meets,
  // by pressing "Send reset link" twice — says neither "rate limit" nor "too
  // many". It says "For security purposes, you can only request this after 51
  // seconds", and it too fell straight through to the raw text.
  if (
    m.includes('rate limit') ||
    m.includes('too many') ||
    m.includes('for security purposes') ||
    m.includes('you can only request this')
  ) {
    return 'Too many attempts. Please wait a minute and try again.';
  }
  if (
    m.includes('weak') ||
    m.includes('pwned') ||
    m.includes('data breach') ||
    m.includes('compromised')
  ) {
    return LEAKED_PASSWORD_MESSAGE;
  }
  if (m.includes('should be at least') || (m.includes('password') && m.includes('characters'))) {
    return 'Your password is too short — use at least 8 characters.';
  }

  return message;
}

/**
 * Did a sign-up find an account that ALREADY EXISTS? (owner, 2026-12-04: "fix it".)
 *
 * Supabase answers a sign-up for an address that already has a confirmed account with
 * SUCCESS — no error, a user object whose `identities` list is EMPTY — and sends no
 * email. It does that on purpose, so nobody can test which addresses have accounts.
 * Our "Check your email" screen then promised an email that never came. The owner
 * chose to say so plainly instead.
 *
 * Only an EMPTY list means "exists": a brand-new account carries its email identity,
 * and an existing but UNCONFIRMED one is sent a fresh confirmation (so "check your
 * email" is true for it). A missing user or a missing list is NOT read as "exists" —
 * we cannot tell, so the ordinary screen stays. Pure, for `e2e/auth-contracts.spec.ts`.
 */
export function signUpFoundExistingAccount(
  user: { identities?: unknown[] | null } | null | undefined,
): boolean {
  return Array.isArray(user?.identities) && user.identities.length === 0;
}

/**
 * The OTHER way Supabase says "this address already has an account": as an ERROR.
 *
 * With "Confirm email" switched OFF (owner, 2026-12-19: the email step lost about 4 in
 * 10 email sign-ups), Supabase no longer hides it behind an empty identity list. It
 * answers `422 user_already_exists`, "User already registered". Both answers must reach
 * the same "You already have an account" screen, so the form asks this as well as
 * `signUpFoundExistingAccount`, and works whichever way the setting is.
 *
 * The CODE is the contract; the wording is a fallback for an older server that sends
 * no code. The phrases are the ones `friendlyAuthError` already knows, verbatim.
 */
export function signUpErrorIsExistingAccount(
  err: { code?: string | null; message?: string | null } | null | undefined,
): boolean {
  if (!err) return false;
  if (err.code === 'user_already_exists' || err.code === 'email_exists') return true;
  const m = (err.message ?? '').toLowerCase();
  return (
    m.includes('already registered') ||
    m.includes('already been registered') ||
    m.includes('already exists')
  );
}

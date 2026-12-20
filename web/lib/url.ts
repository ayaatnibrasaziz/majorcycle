/**
 * THE canonical origin. One constant, imported everywhere — never re-typed.
 *
 * ⚠️ `www` is load-bearing, not cosmetic. The LIVE Stripe webhook is registered at
 * `https://www.majorcycle.com/api/stripe/webhook`, and Stripe counts a 3xx as a
 * FAILED delivery — so the apex, which 307s to `www`, would silently break billing
 * events. Do not "tidy" this to the shorter form.
 *
 * This value was spread across THREE files until Layer G G1, and one of them
 * disagreed: `lib/url.ts` said the apex while `app/layout.tsx` (metadataBase) and
 * `lib/email/format.ts` said `www`. Nothing was broken — `NEXT_PUBLIC_SITE_URL` is
 * set in production, so the fallback never fired — which is exactly the problem:
 * the disagreement was invisible precisely because it was unreachable, and it would
 * have surfaced the first time the env var went missing, in whichever of the three
 * happened to be asked. Rule 11c: one rule, one place.
 */
export const SITE_ORIGIN = 'https://www.majorcycle.com';

/**
 * Canonical site origin for building auth redirect and email-link URLs.
 *
 * Prefers the explicit `NEXT_PUBLIC_SITE_URL` so links never bake in a preview
 * (`*.vercel.app`) or `localhost` origin. Falls back to the live browser origin,
 * then to SITE_ORIGIN for any server-side caller without the env set.
 */
export function getSiteURL(): string {
  const configured = process.env['NEXT_PUBLIC_SITE_URL'];
  if (configured) return configured.replace(/\/+$/, '');
  if (typeof window !== 'undefined') return window.location.origin;
  return SITE_ORIGIN;
}

/**
 * Where a signed-in user lands when no specific destination is requested.
 *
 * THE CHOKE POINT for post-auth navigation. Every Supabase auth email (signup
 * confirmation, magic link, Google OAuth) points at `/auth/callback`, which resolves
 * its destination through `safeNextPath` — so this constant, not the mail templates,
 * decides where those links end up. Changing it here moves all of them at once and
 * cannot leave a broken link behind.
 *
 * The SCREENER (simplify plan, Stage 1, owner-approved 2026-12-10): screening is the
 * product, and in the Philippines launch none of 36 new sign-ups ran a free screen while
 * every one of them landed on Browse. Not Results: that is the OUTPUT of a run, empty on
 * day one (F3 Step 10's reason for leaving it, still true). The Screener works for every
 * reader — a free one with screens left can run one, and a locked one is told why and
 * what to do, on the page.
 *
 * ⚠️ The auth email templates (`lib/email/authTemplates.ts`) name this constant too, and
 * they are PASTED into Supabase's dashboard by hand: after changing it, rebuild them
 * (`pnpm build:auth-emails`) and paste them again.
 */
export const POST_AUTH_HOME = '/run';

/** The public price page. */
export const PRICING_PATH = '/pricing';

/**
 * Where the price page sends a signed-in reader: their own plan, beside the buttons
 * that change it. Read by the page's server redirect AND by the click handler that
 * skips the price page altogether (components/SignedInHomeLinks.tsx), so the two
 * cannot name different places.
 */
export const SIGNED_IN_PRICING_HOME = '/account';

/**
 * The signed-in route group, as `revalidatePath` names it: `app/(app)/layout.tsx`.
 * The first-login acknowledgement refreshes THIS layout and nothing above it. Naming
 * the root layout instead discards the stored copy of every public page on each
 * sign-up (app/(app)/actions.ts says what that did to the home page).
 */
export const SIGNED_IN_LAYOUT = '/(app)';

/**
 * Sanitise a user-supplied `next` redirect target (open-redirect guard).
 *
 * The `next` param flows from `/login?next=…` into `router.push()` and into
 * server `redirect(`${origin}${next}`)` calls. Without validation an attacker
 * could craft `?next=https://evil.com` or `?next=//evil.com` and bounce a freshly
 * authenticated user off-site. We only ever redirect within our own app, so we
 * accept `next` only when it is a single-slash-rooted relative path
 * (`/stocks`, `/stocks/us/AAPL`); everything else — absolute URLs, protocol
 * -relative `//host`, backslash tricks, or a missing value — falls back to
 * `POST_AUTH_HOME`.
 */
export function safeNextPath(next?: string | null): string {
  if (!next) return POST_AUTH_HOME;
  // Must start with exactly one '/', and not '//' or '/\' (protocol-relative).
  if (next[0] !== '/' || next[1] === '/' || next[1] === '\\') return POST_AUTH_HOME;
  // ⚠️ Beta review A-6 (2026-09-28): a browser DELETES tab, LF and CR anywhere in a
  // URL and reads '\' as '/', so `/\t/evil.com` passed the check above and navigated
  // to `//evil.com`. No real in-app path holds a control character or a backslash.
  if (/[\u0000-\u001F\u007F\\]/.test(next)) return POST_AUTH_HOME;
  // And ask the question itself, with the parser a browser navigates with.
  const base = 'https://next.invalid';
  try {
    if (new URL(next, base).origin !== base) return POST_AUTH_HOME;
  } catch {
    return POST_AUTH_HOME;
  }
  return next;
}

/**
 * The address to come back to after signing in: the path AND its query (beta review
 * D-10). A query too long to be a real page's is dropped and the path kept — the
 * reader still lands on the right page, and the sign-in URL stays a sane length.
 * The result is still only a suggestion; `safeNextPath` decides whether it is used.
 */
export const MAX_RETURN_QUERY = 1024;

export function returnPath(pathname: string, search: string): string {
  return search && search.length <= MAX_RETURN_QUERY ? `${pathname}${search}` : pathname;
}

/**
 * The welcome email's button is `/run#tour`. A signed-out reader is sent to /login
 * first, and the browser keeps the `#tour` on that address but the server never sees it,
 * so `next` alone would lose it. Signing in hands it back on (only this one mark: no
 * other fragment is carried, so nothing a page put there can ride along).
 */
export function withTourMark(next: string, hash: string): string {
  return hash === '#tour' && !next.includes('#') ? `${next}#tour` : next;
}

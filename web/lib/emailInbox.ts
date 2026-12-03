/**
 * Where a reader's inbox is, read off the part of their address after the @
 * (owner-approved design, 2026-12-03 — "Check your email" screen).
 *
 * Why: of the first four email sign-ups from the Philippines ads, one never confirmed
 * and one took five and a half hours. Google sign-ups got in instantly. A button that
 * opens the right inbox removes the "now go and find the email" step for the big
 * providers.
 *
 * ⚠️ ONLY the big public providers, matched exactly. A work, school or small-provider
 * address gets NO button (null), because we cannot know where that inbox lives, and a
 * button to the wrong place is worse than none. Those readers get the same written
 * help without it. Pure, so `e2e/email-inbox.spec.ts` drives it directly.
 *
 * Every link is the provider's own web address over https, opened in a new tab, so the
 * reader keeps this page (and its "Resend" button). On a phone with the provider's app
 * installed, the system may open the app instead; both land in the inbox.
 */
export interface Inbox {
  /** A short name for Analytics (`check_email`'s `provider`) — never the address. */
  id: 'gmail' | 'yahoo' | 'outlook' | 'icloud' | 'proton';
  /** The button's words: "Open Gmail". */
  label: string;
  url: string;
}

/** Our sender's domain — Gmail's link searches for it, so the email is on top. */
export const SENDER_DOMAIN = 'majorcycle.com';

/**
 * A country-code ending after a provider's name: `.com`, `.co.uk`, `.com.ph`, `.ph`, `.de`.
 * Anchored, so `yahoo.example.org` and `notyahoo.com` never match.
 */
const TLD = String.raw`(?:com|net|co|[a-z]{2})(?:\.[a-z]{2})?`;

const PROVIDERS: ReadonlyArray<{ match: RegExp; inbox: Inbox }> = [
  {
    match: /^(?:gmail\.com|googlemail\.com)$/,
    inbox: {
      id: 'gmail',
      label: 'Open Gmail',
      // The search puts our email first even when it went to Promotions or Spam.
      url: `https://mail.google.com/mail/u/0/#search/from%3A${SENDER_DOMAIN}+in%3Aanywhere`,
    },
  },
  {
    match: new RegExp(`^(?:yahoo\\.${TLD}|ymail\\.com|rocketmail\\.com)$`),
    inbox: { id: 'yahoo', label: 'Open Yahoo Mail', url: 'https://mail.yahoo.com/' },
  },
  {
    match: new RegExp(`^(?:outlook\\.${TLD}|hotmail\\.${TLD}|live\\.${TLD}|msn\\.com)$`),
    inbox: { id: 'outlook', label: 'Open Outlook', url: 'https://outlook.live.com/mail/' },
  },
  {
    match: /^(?:icloud\.com|me\.com|mac\.com)$/,
    inbox: { id: 'icloud', label: 'Open iCloud Mail', url: 'https://www.icloud.com/mail/' },
  },
  {
    match: /^(?:proton\.me|protonmail\.com|protonmail\.ch|pm\.me)$/,
    inbox: { id: 'proton', label: 'Open Proton Mail', url: 'https://mail.proton.me/' },
  },
];

/** The reader's inbox, or null when we cannot know it (any other domain, or no @). */
export function inboxFor(email: string): Inbox | null {
  const at = email.trim().lastIndexOf('@');
  if (at < 1) return null;
  const domain = email.trim().slice(at + 1).toLowerCase();
  return PROVIDERS.find((p) => p.match.test(domain))?.inbox ?? null;
}

/**
 * The folder names that provider's readers will recognise for "it went somewhere
 * else". Gmail sorts mail into Promotions; Outlook and the rest call it Junk.
 */
export function elsewhereFolders(inbox: Inbox | null): string {
  if (inbox?.id === 'gmail') return 'Spam or Promotions';
  if (inbox?.id === 'yahoo') return 'Spam';
  return 'Spam or Junk';
}

/** Seconds between resends. Supabase refuses a second request inside 60 s anyway. */
export const RESEND_COOLDOWN_S = 60;

/** What `check_email` events carry as `provider`: the inbox's short name, or 'other'. */
export function inboxProvider(email: string): string {
  return inboxFor(email)?.id ?? 'other';
}

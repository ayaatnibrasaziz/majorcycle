/**
 * A strong password for a reader who has just been told theirs is on a public list.
 *
 * Found 2026-12-22: Supabase's leaked-password check had refused about ten people since
 * 1 December; of the nine who could be traced, three never signed up and one was refused
 * four times. The phone keyboard's own suggestion does not appear inside Facebook's
 * browser, which is where ad visitors sign up. The check itself stays ON.
 *
 * Three groups of four, so it can be read aloud or copied by hand; no 0/o, 1/l/i.
 * One capital and at least one digit, so it also passes a stricter rule than ours.
 */
const LETTERS_AND_DIGITS = 'abcdefghjkmnpqrstuvwxyz23456789';

function pick(length: number): string {
  // Bytes past the last whole multiple are thrown away: `% 31` alone would favour
  // the first few letters.
  const limit = 256 - (256 % LETTERS_AND_DIGITS.length);
  let out = '';
  while (out.length < length) {
    for (const byte of crypto.getRandomValues(new Uint8Array(length * 2))) {
      if (byte < limit && out.length < length) out += LETTERS_AND_DIGITS[byte % LETTERS_AND_DIGITS.length];
    }
  }
  return out;
}

export function suggestPassword(): string {
  let raw = pick(12);
  while (!/^[a-z]/.test(raw) || !/\d/.test(raw)) raw = pick(12);
  const word = raw[0]!.toUpperCase() + raw.slice(1);
  return `${word.slice(0, 4)}-${word.slice(4, 8)}-${word.slice(8)}`;
}

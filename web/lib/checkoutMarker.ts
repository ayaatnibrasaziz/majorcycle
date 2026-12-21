/*
 * The marker a reader leaves behind on their way to Stripe. It covers all three ways back:
 * Stripe's own link, the phone's Back button, and opening the site again later. The first
 * was the only one the site could see before, and Back is what a phone reader presses.
 *
 * Apart from the question itself (lib/checkoutFeedback.ts) because every signed-in page
 * loads this file, and only a reader who left Stripe needs the other.
 */
export const CHECKOUT_LEFT_KEY = 'mc:checkout-left-v1';
const ASKED_KEY = 'mc:checkout-asked-v1';
const WEEK = 7 * 86_400_000;

const recent = (key: string): boolean => {
  try {
    const at = Number(localStorage.getItem(key));
    return at > 0 && Date.now() - at < WEEK;
  } catch {
    return false; // Storage unavailable (private mode): there is nothing to ask about.
  }
};
const stamp = (key: string) => {
  try {
    localStorage.setItem(key, String(Date.now()));
  } catch {
    // As above.
  }
};

/** Called just before the browser leaves for Stripe. */
export const leavingForCheckout = () => stamp(CHECKOUT_LEFT_KEY);
/** Left within the last week, and not already asked this week. */
export const cameBackUnpaid = () => recent(CHECKOUT_LEFT_KEY) && !recent(ASKED_KEY);
export function forgetCheckout(): void {
  try {
    localStorage.removeItem(CHECKOUT_LEFT_KEY);
  } catch {
    // As above.
  }
}
/** Answered or closed: not asked again for a week. */
export function checkoutAsked(): void {
  forgetCheckout();
  stamp(ASKED_KEY);
}

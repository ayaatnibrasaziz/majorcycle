/**
 * Run `start` once the page has finished loading, or `capMs` after this call if it
 * never does. Returns a cancel.
 *
 * ⚠️ WHY A LIMIT (2026-12-22). `load` waits for every image and for a film's first
 * frame, so ONE file a browser cannot finish holds it back for good. The landing film's
 * WebM did exactly that in WebKit (the engine of every iPhone browser): the page looked
 * finished and worked, `load` never fired, and Google Analytics, which waited for it,
 * never started. The film now offers MP4 first; this is so the next stuck file cannot
 * do it again.
 *
 * Self-contained on purpose: e2e/landing.spec.ts runs this very function in a real page.
 */
export function whenLoaded(start: () => void, capMs: number): () => void {
  let done = false;
  let timer = 0;
  const run = () => {
    if (done) return;
    cancel();
    start();
  };
  const cancel = () => {
    done = true;
    window.clearTimeout(timer);
    window.removeEventListener('load', run);
  };
  if (document.readyState === 'complete') {
    run();
  } else {
    window.addEventListener('load', run);
    timer = window.setTimeout(run, capMs);
  }
  return cancel;
}

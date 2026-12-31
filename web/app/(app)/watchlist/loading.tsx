import './watchlist.css';

/** Shown the moment the tab is pressed, in the page's own shape. */
export default function WatchlistLoading() {
  return (
    <div className="wl" aria-hidden="true">
      <div className="wl-main wl-skeleton">
        <span style={{ height: 44 }} />
        <span style={{ height: 40, width: 150 }} />
        <span style={{ height: 420 }} />
      </div>
      <div className="wl-side wl-skeleton">
        <span style={{ height: 620 }} />
      </div>
    </div>
  );
}

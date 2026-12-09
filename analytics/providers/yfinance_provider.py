import logging
import random
import re
import time
from datetime import timedelta
from io import StringIO
from typing import Any, Optional, cast

import numpy as np
import pandas as pd
import requests
import requests_cache
import yfinance as yf  # type: ignore[import-untyped]

from analytics.providers.base import (
    Currency,
    DataProvider,
    EnrichedData,
    FundamentalsSnapshot,
    Market,
    NewsItem,
)
from analytics.providers.field_spec import normalise_fundamentals

logger = logging.getLogger(__name__)

_ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

_MAX_RETRIES = 3
_RETRY_BACKOFF_BASE = 2
_MIN_BARS = 280  # lookback(252) + pivot_bars(5)*2 + buffer
_DOWNLOAD_PERIOD = "max"

# Sanity floor for split detection. A real stock split is never within a few
# percent of 1.0 (the smallest genuine ones we see — e.g. FDX 1.241, HON 0.5 —
# are well clear of it). yfinance occasionally emits a tiny "Stock Splits" value
# that isn't a real corporate action (e.g. SPGI 1.057 on 2026-07-01). Recording
# one creates a split_events row the resolver can NEVER clear: its ±20% cliff-match
# tolerance (1/ratio ≈ 0.95 for a 1.057 ratio) overlaps ordinary daily volatility,
# so it perpetually "matches" a normal down-day and churns 'pending' until it ages
# out of the 1-month detection window. Ignore these near-1.0 ratios at the source.
_MIN_SPLIT_DEVIATION = 0.10


def _safe(v: Any) -> Optional[float]:
    try:
        f = float(v)
        if np.isnan(f) or np.isinf(f):
            return None
        return round(f, 4)
    except Exception:
        return None


def _pct(v: Any) -> Optional[float]:
    r = _safe(v)
    return round(r * 100, 4) if r is not None else None


def _safe_int(v: Any) -> Optional[int]:
    f = _safe(v)
    return round(f) if f is not None else None


def _is_small_unit_row(row_name: str) -> bool:
    """A statement row whose values are per-share figures or rates, not money.

    Matched on whole words, so "Diluted EPS" and "Tax Rate For Calcs" count
    and "Reconciled Depreciation" does not.
    """
    words = row_name.lower().replace("_", " ").split()
    return "eps" in words or "rate" in words or ("per" in words and "share" in words)


def _infer_market(ticker: str) -> Market:
    # Canada has TWO suffixes: `.TO` (TSX) and `.V` (TSX Venture). Listing only
    # `.TO` silently filed venture stocks under "us" — wrong country badge, wrong
    # benchmark to compare against, wrong Browse filter. Kept in step with
    # web/lib/ticker.ts MARKET_SUFFIXES and daily_refresh._infer_market.
    if ticker.endswith(".AX"):
        return "au"
    if ticker.endswith(".TO") or ticker.endswith(".V"):
        return "ca"
    return "us"


def _infer_currency(info: dict[str, Any]) -> Currency:
    c = str(info.get("currency", ""))
    if c == "AUD":
        return "AUD"
    if c == "CAD":
        return "CAD"
    return "USD"


class YFinanceProvider(DataProvider):

    def __init__(self, cache_hours: int = 6) -> None:
        requests_cache.install_cache(
            "yf_cache",
            expire_after=timedelta(hours=cache_hours),
            allowable_methods=["GET"],
        )
        # ticker -> bar count, for the last full-history fetch that came back SHORT.
        # See DataProvider.history_too_short.
        self._too_short: dict[str, int] = {}

    def history_too_short(self, ticker: str) -> Optional[int]:
        return self._too_short.get(ticker)

    @property
    def name(self) -> str:
        return "yfinance"

    def is_healthy(self) -> bool:
        try:
            t = yf.Ticker("AAPL")
            df: Any = t.history(period="5d", auto_adjust=True)
            return df is not None and not df.empty
        except Exception:
            return False

    def fetch_price_history(self, ticker: str, period: str = "max") -> Optional[pd.DataFrame]:
        df, _ = self._download_with_retry(ticker, period=period)
        return df

    def fetch_fundamentals(self, ticker: str) -> Optional[FundamentalsSnapshot]:
        try:
            t = yf.Ticker(ticker)
            info: dict[str, Any] = {}
            try:
                info = t.info or {}
            except Exception:
                pass
            if not info or not any(
                k in info
                for k in ("symbol", "longName", "currentPrice", "regularMarketPrice")
            ):
                return None
            return self._extract_fundamentals(ticker, t)
        except Exception as e:
            logger.warning("fetch_fundamentals %s: %s", ticker, e)
            return None

    def fetch_news(self, ticker: str, limit: int = 10) -> list[NewsItem]:
        # Yahoo's per-ticker news call has answered with an error page since
        # late September 2026 (yfinance raises "YAHOO! FINANCE IS CURRENTLY
        # DOWN"), and this method swallowed it, so every stored headline
        # stopped ageing in silence. The search endpoint still carries news,
        # so it is the fallback. Still the same provider.
        raw: list[dict[str, Any]] = []
        try:
            raw = yf.Ticker(ticker).news or []
        except Exception as e:
            logger.info("fetch_news %s: ticker news failed (%s); using search", ticker, e)
        if not raw:
            try:
                raw = self._search_news(ticker, limit)
            except Exception as e:
                logger.warning("fetch_news %s: search news failed: %s", ticker, e)
                return []
        return self._parse_news(raw, limit)

    @staticmethod
    def _news_is_about(
        item: dict[str, Any], ticker: str, siblings: frozenset[str] = frozenset()
    ) -> bool:
        """True when a search result names this company among its tickers.

        Yahoo tags Australian and Canadian stories with either the local
        symbol (CBA.AX) or the bare one (BHP, SHOP), so both count. It also
        tags a dual-listed company's stories with its OTHER listing (CN Rail
        as CNI, Barrick as B, a2 Milk as ATM.NZ, Alphabet as GOOGN), so any
        symbol Yahoo itself reports under the same company name counts too.
        An item with no tag list at all is kept: there is nothing to judge it by.
        """
        related = item.get("relatedTickers")
        if related is None:
            return True
        names = {ticker, ticker.split(".")[0]} | siblings
        return any(r in names for r in related)

    @staticmethod
    def _same_company(quotes: list[dict[str, Any]], name: str) -> frozenset[str]:
        """Symbols Yahoo lists under exactly this company name (other listings).

        Exact match only: a name search for Lowe's also returns Tesla, which
        must not make Tesla's stories count as Lowe's.
        """
        want = name.strip().lower()
        return frozenset(
            str(q["symbol"])
            for q in quotes
            if q.get("symbol")
            and str(q.get("longname") or q.get("shortname") or "").strip().lower() == want
        )

    def _search_news(self, ticker: str, limit: int) -> list[dict[str, Any]]:
        first = yf.Search(ticker, news_count=limit, max_results=3)
        news = [n for n in (first.news or []) if self._news_is_about(n, ticker)]
        if len(news) < max(1, limit // 2):
            # A suffixed symbol (BHP.AX, SHOP.TO) finds the company and few or
            # no stories about it; the company's own name finds them. Measured
            # 2026-12-08: "CBA.AX" returned 0 or 1 stories from call to call,
            # "Commonwealth Bank of Australia" returned 10 every time.
            name: Optional[str] = None
            for q in first.quotes or []:
                if q.get("symbol") == ticker:
                    name = q.get("longname") or q.get("shortname")
                    break
            if name:
                found = yf.Search(str(name), news_count=limit, max_results=5)
                siblings = self._same_company(found.quotes or [], str(name))
                by_name = found.news or []
                seen = {n.get("link") for n in news}
                for n in by_name:
                    if self._news_is_about(n, ticker, siblings) and n.get("link") not in seen:
                        seen.add(n.get("link"))
                        news.append(n)
        def _when(n: dict[str, Any]) -> int:
            try:
                return int(n.get("providerPublishTime") or 0)
            except (TypeError, ValueError):
                return 0

        news.sort(key=_when, reverse=True)
        return news

    @staticmethod
    def _parse_news(raw: list[dict[str, Any]], limit: int) -> list[NewsItem]:
        items: list[NewsItem] = []
        for item in raw[:limit]:
            try:
                # yfinance ≥0.2.50 wraps everything in item['content']; older
                # versions and the search endpoint return a flat dict.
                content: dict[str, Any] = item.get("content") or {}
                title: str = str(content.get("title") or item.get("title", ""))
                canon: dict[str, Any] = (
                    content.get("canonicalUrl")
                    or content.get("clickThroughUrl")
                    or {}
                )
                url: str = str(
                    canon.get("url")
                    or item.get("link")
                    or item.get("url", "")
                )
                pub_date: str = str(content.get("pubDate") or "")
                if not pub_date:
                    ts: int = int(item.get("providerPublishTime") or 0)
                    pub_date = pd.Timestamp(ts, unit="s").isoformat() if ts else ""
                provider: dict[str, Any] = content.get("provider") or {}
                source: str = str(
                    provider.get("displayName")
                    or item.get("publisher", "Yahoo Finance")
                )
                if title and url:
                    items.append(
                        NewsItem(title=title, url=url, published_at=pub_date, source=source)
                    )
            except Exception as e:
                logger.debug("fetch_news: skipped one item: %s", e)
        return items

    def fetch_enriched_data(self, ticker: str) -> Optional[EnrichedData]:
        try:
            t = yf.Ticker(ticker)
            info: dict[str, Any] = {}
            try:
                info = t.info or {}
            except Exception:
                pass

            overview_raw = info.get("longBusinessSummary")
            company_overview: Optional[str] = str(overview_raw) if overview_raw else None

            inc_a = self._extract_statement(self._safe_attr(t, "income_stmt"))
            inc_q = self._extract_statement(self._safe_attr(t, "quarterly_income_stmt"))
            bs_a = self._extract_statement(self._safe_attr(t, "balance_sheet"))
            bs_q = self._extract_statement(self._safe_attr(t, "quarterly_balance_sheet"))
            cf_a = self._extract_statement(self._safe_attr(t, "cashflow"))
            cf_q = self._extract_statement(self._safe_attr(t, "quarterly_cashflow"))

            earnings_hist = self._extract_earnings_history(
                self._safe_attr(t, "earnings_history")
            )
            top_holders = self._extract_top_holders(
                self._safe_attr(t, "institutional_holders")
            )
            insider_tx = self._extract_insider_transactions(
                self._safe_attr(t, "insider_transactions")
            )
            analyst_ud = self._extract_upgrades_downgrades(
                self._safe_attr(t, "upgrades_downgrades")
            )
            # Both currencies, so the P/E series can refuse to mix them.
            fin_cur_raw = info.get("financialCurrency")
            pe_hist = self._compute_pe_history(
                t,
                ticker,
                price_currency=str(_infer_currency(info)),
                financial_currency=str(fin_cur_raw) if fin_cur_raw else None,
            )
            next_ed = self._extract_next_earnings_date(t)

            return EnrichedData(
                company_overview=company_overview,
                income_statement_annual=inc_a,
                income_statement_quarterly=inc_q,
                balance_sheet_annual=bs_a,
                balance_sheet_quarterly=bs_q,
                cashflow_annual=cf_a,
                cashflow_quarterly=cf_q,
                earnings_history=earnings_hist,
                top_holders=top_holders,
                insider_transactions=insider_tx,
                analyst_upgrades_downgrades=analyst_ud,
                pe_history=pe_hist,
                next_earnings_date=next_ed,
            )
        except Exception as e:
            logger.warning("fetch_enriched_data %s: %s", ticker, e)
            return None

    @staticmethod
    def _extract_next_earnings_date(ticker_obj: Any) -> Optional[str]:
        """Pull next-earnings DATE from yfinance t.calendar.

        Returns 'YYYY-MM-DD' or None. Guaranteed never to return a
        malformed string like '[]' (yfinance returns empty lists for
        many ASX/TSX stocks; sending that to a DATE column kills the
        whole row upsert).
        """
        try:
            cal = YFinanceProvider._safe_attr(ticker_obj, "calendar")
            if cal is None:
                return None

            # Pull the raw value out of either dict or DataFrame shape
            raw: Any = None
            if isinstance(cal, dict):
                raw = cal.get("Earnings Date")
            elif isinstance(cal, pd.DataFrame):
                if "Earnings Date" in cal.columns:
                    vals = cal["Earnings Date"].dropna()
                    if not vals.empty:
                        raw = vals.iloc[0]

            if raw is None:
                return None

            # Unwrap list/tuple — yfinance returns [Timestamp(...)] sometimes,
            # and empty [] when the calendar is unavailable
            if isinstance(raw, (list, tuple)):
                if len(raw) == 0:
                    return None
                raw = raw[0]
                if raw is None:
                    return None

            # Timestamp / datetime-like
            date_attr = getattr(raw, "date", None)
            if callable(date_attr):
                try:
                    return str(date_attr())
                except Exception:
                    return None

            # Last resort: only accept strings that already look like ISO dates
            s = str(raw)[:10] if raw is not None else ""
            return s if _ISO_DATE_RE.match(s) else None
        except Exception:
            return None

    @staticmethod
    def _safe_attr(obj: Any, attr: str) -> Any:
        try:
            return getattr(obj, attr, None)
        except Exception:
            return None

    def _extract_statement(self, df: Any) -> dict[str, Any]:
        if df is None or not isinstance(df, pd.DataFrame) or df.empty:
            return {}
        try:
            labels = [
                str(c.date()) if hasattr(c, "date") else str(c)
                for c in df.columns
            ]
            result: dict[str, Any] = {"labels": labels}
            for row in df.index:
                raw_key = str(row).lower().strip()
                key = (
                    raw_key
                    .replace(" ", "_")
                    .replace("/", "_")
                    .replace("-", "_")
                    .replace(".", "")
                    .replace(",", "")
                    .replace("(", "")
                    .replace(")", "")
                )
                # Money rows are whole currency units. Per-share and rate rows
                # are not: rounding them to 0 places stored Apple's earnings
                # per share as 9, 7, 6, 6 and every tax rate as 0.
                places = 4 if _is_small_unit_row(raw_key) else 0
                vals: list[Any] = []
                for v in df.loc[row]:
                    try:
                        fv = float(v)
                        vals.append(None if (np.isnan(fv) or np.isinf(fv)) else round(fv, places))
                    except Exception:
                        vals.append(None)
                result[key] = vals
            return result
        except Exception as e:
            logger.debug("_extract_statement error: %s", e)
            return {}

    def _extract_earnings_history(self, df: Any) -> list[dict[str, Any]]:
        if df is None or not isinstance(df, pd.DataFrame) or df.empty:
            return []
        try:
            rows: list[dict[str, Any]] = []
            for idx, row in df.iterrows():
                date_str = str(idx.date()) if hasattr(idx, "date") else str(idx)
                entry: dict[str, Any] = {"date": date_str}
                for col in df.columns:
                    col_key = (
                        str(col)
                        .lower()
                        .replace(" ", "_")
                        .replace("(", "")
                        .replace(")", "")
                        .replace("%", "pct")
                    )
                    entry[col_key] = _safe(row[col])
                rows.append(entry)
            return rows[-20:]
        except Exception as e:
            logger.debug("_extract_earnings_history error: %s", e)
            return []

    def _extract_top_holders(self, df: Any) -> list[dict[str, Any]]:
        if df is None or not isinstance(df, pd.DataFrame) or df.empty:
            return []
        try:
            holders: list[dict[str, Any]] = []
            for _, row in df.iterrows():
                holders.append({
                    "holder": str(row.get("Holder", row.get("Name", ""))),
                    "shares": _safe_int(row.get("Shares")),
                    "pct_out": _safe(row.get("% Out", row.get("pctHeld"))),
                    "value": _safe(row.get("Value")),
                    "date_reported": str(row.get("Date Reported", "")),
                })
            return holders[:15]
        except Exception as e:
            logger.debug("_extract_top_holders error: %s", e)
            return []

    @staticmethod
    def _classify_transaction(text: str) -> str:
        t = text.lower()
        if "sale" in t:
            return "Sale"
        if "purchase" in t:
            return "Purchase"
        if "award" in t or "grant" in t:
            return "Award"
        if "gift" in t:
            return "Gift"
        return "Other"

    def _extract_insider_transactions(self, df: Any) -> list[dict[str, Any]]:
        if df is None or not isinstance(df, pd.DataFrame) or df.empty:
            return []
        try:
            # yfinance returns a RangeIndex; the actual transaction date is in
            # the "Start Date" column (not the index).
            date_col = next(
                (c for c in ["Start Date", "startDate", "Date", "date"] if c in df.columns),
                None,
            )
            df_sorted = (
                df.sort_values(date_col, ascending=False)
                if date_col
                else df.sort_index(ascending=False)
            )
            txs: list[dict[str, Any]] = []
            for _, row in df_sorted.iterrows():
                if date_col:
                    date_val = row.get(date_col)
                    if date_val is not None and not pd.isna(date_val):
                        date_str = (
                            str(date_val.date())
                            if hasattr(date_val, "date")
                            else str(date_val)[:10]
                        )
                    else:
                        date_str = ""
                else:
                    date_str = ""
                text = str(row.get("Text", "")).strip()
                txs.append({
                    "date": date_str,
                    "insider": str(row.get("Insider", "")),
                    "position": str(row.get("Position", "")),
                    "type": self._classify_transaction(text),
                    "text": text,
                    "shares": _safe_int(row.get("Shares")),
                    "value": _safe(row.get("Value")),
                })
            return txs[:50]
        except Exception as e:
            logger.debug("_extract_insider_transactions error: %s", e)
            return []

    def _extract_upgrades_downgrades(self, df: Any) -> list[dict[str, Any]]:
        if df is None or not isinstance(df, pd.DataFrame) or df.empty:
            return []
        try:
            df_sorted = df.sort_index(ascending=False)
            changes: list[dict[str, Any]] = []
            for idx, row in df_sorted.iterrows():
                date_str = str(idx.date()) if hasattr(idx, "date") else str(idx)
                changes.append({
                    "date": date_str,
                    "firm": str(row.get("Firm", "")),
                    "to_grade": str(row.get("ToGrade", "")),
                    "from_grade": str(row.get("FromGrade", "")),
                    "action": str(row.get("Action", "")),
                })
            return changes[:50]
        except Exception as e:
            logger.debug("_extract_upgrades_downgrades error: %s", e)
            return []

    def _compute_pe_history(
        self,
        ticker_obj: Any,
        ticker: str,
        price_currency: Optional[str] = None,
        financial_currency: Optional[str] = None,
    ) -> list[dict[str, Any]]:
        # A P/E is a SHARE PRICE divided by EARNINGS PER SHARE, and this builds it
        # from two different sources: prices come from the exchange (the trading
        # currency) while the EPS row comes off the income statement (the
        # reporting currency). For the 79 stocks where those differ, every point
        # on the Valuation History chart is wrong by the exchange rate — Barrick
        # read 19.2x on that chart while the Key Metrics table on the SAME PAGE
        # said 10.1x, because Yahoo's own `trailingPE` is currency-corrected and
        # ours was not.
        #
        # Withheld rather than converted. A single FX rate can't fix it (rates
        # move 15-30% over the five years plotted, so the shape distorts too, not
        # just the level), and converting properly needs a historical FX series —
        # a real feature, not a patch. The card simply doesn't render, which is
        # the same posture the scorer takes for a pillar it can't measure.
        if (
            price_currency
            and financial_currency
            and price_currency != financial_currency
        ):
            logger.debug(
                "%s: skipping pe_history — prices in %s but earnings reported in %s",
                ticker, price_currency, financial_currency,
            )
            return []
        try:
            def _find_eps_row(df: pd.DataFrame) -> Any:
                for candidate in df.index:
                    if "diluted" in str(candidate).lower() and "eps" in str(candidate).lower():
                        return candidate
                for candidate in df.index:
                    if "basic" in str(candidate).lower() and "eps" in str(candidate).lower():
                        return candidate
                return None

            # Build an EPS timeline: (timestamp, eps_value) pairs, oldest first.
            # Annual entries (income_stmt) cover ~4 fiscal years; quarterly TTM
            # entries add more-accurate recent data. Monthly price samples are
            # divided against the most recently known EPS for ~60 data points.
            eps_timeline: list[tuple[pd.Timestamp, float]] = []

            ais = self._safe_attr(ticker_obj, "income_stmt")
            if ais is not None and isinstance(ais, pd.DataFrame) and not ais.empty:
                eps_row = _find_eps_row(ais)
                if eps_row is not None:
                    for col in ais.columns:
                        val = _safe(ais.loc[eps_row, col])
                        if val is not None and val > 0:
                            ts = pd.Timestamp(col)
                            if ts.tz is not None:
                                ts = ts.tz_localize(None)  # local date, not UTC
                            eps_timeline.append((ts, val))

            qis = self._safe_attr(ticker_obj, "quarterly_income_stmt")
            if qis is not None and isinstance(qis, pd.DataFrame) and not qis.empty:
                eps_row_q = _find_eps_row(qis)
                if eps_row_q is not None:
                    q_eps: dict[Any, Optional[float]] = {
                        c: _safe(qis.loc[eps_row_q, c]) for c in qis.columns
                    }
                    q_dates = sorted(q_eps.keys())
                    for i in range(3, len(q_dates)):
                        window = q_dates[i - 3: i + 1]
                        clean: list[float] = [v for d in window if (v := q_eps.get(d)) is not None]
                        if len(clean) < 4:
                            continue
                        ttm = sum(clean)
                        if ttm > 0:
                            ts = pd.Timestamp(q_dates[i])
                            if ts.tz is not None:
                                ts = ts.tz_localize(None)  # local date, not UTC
                            eps_timeline.append((ts, ttm))

            if not eps_timeline:
                return []

            eps_timeline.sort(key=lambda x: x[0])

            try:
                price_df: Any = ticker_obj.history(period="5y", interval="1d", auto_adjust=True)
            except Exception:
                return []
            if price_df is None or price_df.empty:
                return []

            p_idx = pd.DatetimeIndex(price_df.index)
            if p_idx.tz is not None:
                # Local date, not UTC — otherwise an ASX bar on the 1st of a month
                # resamples into the previous month. Same defect as _download_yfinance.
                p_idx = p_idx.tz_localize(None)
            close_series = pd.Series(price_df["Close"].values, index=p_idx, dtype=float)
            monthly = close_series.resample("ME").last().dropna()

            eps_dates = [e[0] for e in eps_timeline]
            eps_values = [e[1] for e in eps_timeline]

            results: list[dict[str, Any]] = []
            for month_end, price in monthly.items():
                # monthly.items() keys are typed Hashable; cast to Timestamp for
                # comparison with eps_dates (list[Timestamp]) and for strftime.
                me = pd.Timestamp(cast(Any, month_end))
                applicable_eps: Optional[float] = None
                for j in range(len(eps_dates) - 1, -1, -1):
                    if eps_dates[j] <= me:
                        applicable_eps = eps_values[j]
                        break

                if applicable_eps is None or applicable_eps <= 0:
                    continue

                pe_val = round(float(price) / applicable_eps, 2)
                if 0 < pe_val < 2000:
                    results.append({"date": me.strftime("%Y-%m-%d"), "pe": pe_val})

            return results
        except Exception as e:
            logger.debug("_compute_pe_history %s: %s", ticker, e)
            return []

    def _download_yfinance(self, ticker_str: str, period: str = _DOWNLOAD_PERIOD) -> tuple[Optional[pd.DataFrame], Any]:
        try:
            t = yf.Ticker(ticker_str)
            raw: Any = t.history(period=period, interval="1d", auto_adjust=True)
            if raw is None or raw.empty:
                return None, None
            df = pd.DataFrame(raw)
            df.index = pd.to_datetime(df.index)
            if df.index.tz is not None:
                # Keep the EXCHANGE'S OWN calendar date. yfinance stamps each daily
                # bar at midnight in the exchange's timezone, so the local date IS
                # the trading date. tz_convert(None) converts to UTC first, which is
                # only harmless for exchanges west of Greenwich: NY/Toronto midnight
                # is 04:00-05:00 UTC the SAME day, but Sydney midnight is 13:00-14:00
                # UTC the day BEFORE. That shipped every ASX bar one day early for
                # the whole history (0 Fridays and ~50 Sundays a year), while US/CA
                # looked perfect — see the regression test in test_yfinance_provider.
                # tz_localize(None) drops the zone and keeps the local wall time.
                df.index = df.index.tz_localize(None)
            # Capture split events in this window from yfinance's actions calendar
            # (the authoritative "Stock Splits" column) BEFORE trimming to OHLCV. The
            # daily refresh uses this to trigger a full re-adjusted re-pull — a real
            # price move never appears here, so it can't false-fire like a price-ratio
            # heuristic would.
            # Dividends in this window, captured for the SAME reason splits are.
            #
            # ⚠️ **A dividend re-adjusts every EARLIER bar, not just today's.** With
            # `auto_adjust=True` yfinance divides the whole prior series by a factor
            # that changes each time the company goes ex-dividend. So a refresh that
            # only fetches a recent window stores today's bars on the NEW basis and
            # leaves years of older bars on the OLD one — the peak included. Measured
            # 2026-08-29 across the companies named in the articles: the ratio between
            # our stored history and a fresh pull is a CONSTANT 1.017-1.035 on every
            # bar before the company's last ex-dividend date and exactly 1.0000 after
            # it. Nothing errors, nothing looks odd, and a fall reads up to 2 points
            # deeper than it was — a perfectly plausible number that is simply wrong.
            #
            # ⚠️ Unlike a split there is nothing to VERIFY afterwards. A split can
            # leave a visible cliff if the provider's own history is inconsistent
            # (see MNST, audit F-030), which is why splits get a pending/resolve
            # cycle. A dividend adjustment is a smooth rescale of the whole series:
            # either the re-pull happened or it did not. So this attr only triggers
            # the re-pull, and carries no ratio and no event record.
            #
            # Two attrs, for the same reason splits have two: `recent_dividends`
            # is the RE-PULL TRIGGER (dates only, and the refresh reads nothing
            # else from it), `recent_dividend_events` is the RECORD written to
            # `dividend_events` so the database can answer "why was this company
            # re-fetched last night?". Keeping the trigger a bare list of dates
            # means the thing the pipeline depends on cannot be broken by adding
            # a field to the record.
            div_dates: list[str] = []
            div_events: list[dict[str, Any]] = []
            if "Dividends" in df.columns:
                dv = df["Dividends"].fillna(0)
                for d in df.index[dv != 0]:
                    iso = d.strftime("%Y-%m-%d")
                    div_dates.append(iso)
                    # Per-share, in the stock's own currency. Recorded for
                    # visibility only — nothing computes with it, so a provider
                    # oddity here can never move a published figure.
                    div_events.append({"date": iso, "amount": float(dv[d])})

            split_dates: list[str] = []
            split_events: list[dict[str, Any]] = []
            if "Stock Splits" in df.columns:
                sp = df["Stock Splits"].fillna(0)
                for d in df.index[sp != 0]:
                    # The "Stock Splits" value is the split ratio (0.3333 = 1-for-3
                    # reverse; 2.0 = 2-for-1 forward). Surfaced so the daily refresh can
                    # record + verify the split (C-R9), not just trigger a re-pull.
                    ratio = float(sp[d])
                    # Ignore spurious near-1.0 "splits" (see _MIN_SPLIT_DEVIATION) —
                    # a genuine split is never this close to 1.0, and recording one
                    # leaves an un-resolvable 'pending' row. Skip it from BOTH the
                    # re-pull trigger and the recorded events.
                    if abs(ratio - 1.0) < _MIN_SPLIT_DEVIATION:
                        continue
                    iso = d.strftime("%Y-%m-%d")
                    split_dates.append(iso)
                    split_events.append({"date": iso, "ratio": ratio})
            df = df[["Open", "High", "Low", "Close", "Volume"]]
            # Drop glitch bars with a non-positive close. yfinance occasionally
            # serves a lone $0.00 close surrounded by normal prices (e.g. ENB.TO
            # 2003-05-19, CM.TO 2001-12-26); a $0 close reads as a -100% drawdown
            # and pins the cycle's lower bound to -100%. A real price is always > 0.
            df = df[df["Close"].notna() & (df["Close"] > 0)].copy()
            df[["Open", "High", "Low", "Volume"]] = (
                df[["Open", "High", "Low", "Volume"]].ffill()
            )
            if period == _DOWNLOAD_PERIOD and len(df) < _MIN_BARS:
                # A real answer, not a failure: remembered so the retry loop stops
                # and the refresh can say "too new" rather than "all sources failed".
                self._too_short[ticker_str] = len(df)
                return None, None
            self._too_short.pop(ticker_str, None)
            df.attrs["recent_splits"] = split_dates
            df.attrs["recent_split_events"] = split_events
            df.attrs["recent_dividends"] = div_dates
            df.attrs["recent_dividend_events"] = div_events
            return df, t
        except Exception as e:
            logger.debug("yfinance error for %s: %s", ticker_str, e)
            return None, None

    def _download_stooq(self, ticker_str: str) -> tuple[Optional[pd.DataFrame], None]:
        """Last-resort price source when Yahoo has failed every retry.

        ⚠️ **MEASURED DEAD, 2026-08-30, and the failure wears a success code.**
        Driven through this very function from Australia, it returns None for
        every ticker in every market — AAPL included. Stooq now sits behind a
        JavaScript bot check:

            no User-Agent (what this code sends) → HTTP 404, an HTML page
            browser User-Agent                   → HTTP 200, 796 bytes of
                                                   "This site requires JavaScript
                                                   to verify your browser"

        That is audit F-027's shape exactly — the ASX listings source did the same
        thing and returned nothing for a month while the workflow stayed green.
        The difference is that this one fails SAFE: HTML does not parse into OHLCV
        columns, so it returns None rather than garbage. It is decoration, not
        protection, and the log line below is there so nobody reads a silent None
        as "the fallback tried and this ticker simply isn't on Stooq".

        Whether to replace the source is the owner's call — recorded, not decided
        here. One limit on the measurement, stated rather than buried: it was taken
        from one machine in Australia. A block can be IP-dependent, and GitHub
        Actions runs from Azure US addresses, so the nightly job may see something
        different. The `content-type` check below is what would tell us.

        ⚠️ **And it must stay restricted to FULL pulls — do not widen it to the
        nightly incremental path.** The roadmap's part-1 plan assumed that widening
        was the fix; measuring says the opposite. Yahoo's bars are
        `auto_adjust=True` (split- and dividend-adjusted relative to the latest
        bar); Stooq's are not on that basis. Splicing Stooq bars into a Yahoo
        series would put one company's history on two adjustment bases — which is
        precisely the defect fixed on 2026-08-30 after it made every drawdown on
        the site up to two points too deep for a year (CLAUDE.md 11ae). A whole
        series from one source is self-consistent; a spliced one is not. The real
        answer to a transient miss is the two-pass retry in `daily_refresh.run`,
        not a second source stitched into the middle of a series.
        """
        try:
            # ⚠️ `.us` is hard-coded and only correct for US tickers — `BHP.AX`
            # becomes the meaningless `bhp.ax.us`. Left as-is rather than guessed
            # at: Stooq's own AU/CA suffixes could not be confirmed, because every
            # probe hit the bot wall above. Fixing a symbol map against a source
            # that answers nothing would be inventing a contract (CLAUDE.md 11g).
            url = f"https://stooq.com/q/d/l/?s={ticker_str.lower()}.us&i=d"
            resp = requests.get(url, timeout=15)
            ctype = resp.headers.get("content-type", "")
            if "html" in ctype.lower():
                # A success code carrying an error page. Say so loudly and
                # distinctly: "the fallback source refused us" and "the fallback
                # has no data for this ticker" are different facts, and letting
                # them share one silent None is how a source stays dead for a
                # month (F-027).
                logger.warning(
                    "stooq: HTTP %d but content-type %r for %s — the fallback source is "
                    "serving a page, not data. The Yahoo fallback is NOT working.",
                    resp.status_code, ctype, ticker_str,
                )
                return None, None
            if resp.status_code != 200 or len(resp.text) < 100:
                return None, None
            df = pd.read_csv(StringIO(resp.text))
            df.columns = pd.Index([c.strip().capitalize() for c in df.columns])
            if "Date" not in df.columns:
                return None, None
            df["Date"] = pd.to_datetime(df["Date"])
            df = df.set_index("Date").sort_index()
            for col in ["Open", "High", "Low", "Close", "Volume"]:
                if col not in df.columns:
                    return None, None
            df = df[["Open", "High", "Low", "Close", "Volume"]]
            # Drop glitch bars with a non-positive close (see _download_yfinance).
            df = df[df["Close"].notna() & (df["Close"] > 0)].copy()
            df[["Open", "High", "Low", "Volume"]] = (
                df[["Open", "High", "Low", "Volume"]].ffill()
            )
            if len(df) < _MIN_BARS:
                return None, None
            return df, None
        except Exception as e:
            logger.debug("stooq error for %s: %s", ticker_str, e)
            return None, None

    def _download_with_retry(self, ticker_str: str, period: str = _DOWNLOAD_PERIOD) -> tuple[Optional[pd.DataFrame], Any]:
        for attempt in range(1, _MAX_RETRIES + 1):
            df, t = self._download_yfinance(ticker_str, period=period)
            if df is not None:
                return df, t
            if period == _DOWNLOAD_PERIOD and ticker_str in self._too_short:
                # Retrying cannot lengthen a listing history, and Stooq would only
                # be asked the same question of a dead source.
                logger.info(
                    "%s: only %d trading days of history (need %d) — too new to analyse "
                    "yet; it will be added automatically once it has enough",
                    ticker_str, self._too_short[ticker_str], _MIN_BARS,
                )
                return None, None
            sleep_time = _RETRY_BACKOFF_BASE ** attempt + random.uniform(0, 1)
            logger.debug(
                "%s: attempt %d failed — retry in %.1fs", ticker_str, attempt, sleep_time
            )
            time.sleep(sleep_time)

        if period == _DOWNLOAD_PERIOD:
            logger.debug("%s: trying stooq fallback", ticker_str)
            df, _ = self._download_stooq(ticker_str)
            if df is not None:
                logger.info("%s: using stooq data (Yahoo failed)", ticker_str)
                return df, None

        logger.warning("%s: all data sources failed", ticker_str)
        return None, None

    def _extract_fundamentals(self, ticker: str, ticker_obj: Any) -> FundamentalsSnapshot:
        try:
            info: dict[str, Any] = ticker_obj.info or {}
        except Exception:
            info = {}

        def g(key: str) -> Any:
            return info.get(key)

        market = _infer_market(ticker)
        currency = _infer_currency(info)
        # The statements' own currency, kept verbatim (it can be any currency,
        # not just our three). Falls back to the price currency when yfinance
        # doesn't say, which is the overwhelmingly common case.
        fin_currency_raw = info.get("financialCurrency")
        financial_currency = str(fin_currency_raw) if fin_currency_raw else currency

        market_cap = _safe(g("marketCap"))
        if market_cap is None:
            # yfinance's `info` blob intermittently omits marketCap for a large,
            # healthy, actively-traded company. Measured on the run of
            # 2026-08-27: 15 of 863, among them Salesforce, Lowe's and Micron.
            # Nothing errors — the key is simply absent — so the value arrives
            # as None and (before the guard in daily_refresh) DELETED a good
            # stored figure. `fast_info` is a different endpoint on the same
            # object and carried a cap for all 15, so ask it before giving up.
            fast = self._safe_attr(ticker_obj, "fast_info")
            if fast is not None:
                for key in ("market_cap", "marketCap"):
                    try:
                        raw = fast.get(key) if hasattr(fast, "get") else getattr(fast, key, None)
                    except Exception:
                        raw = None
                    market_cap = _safe(raw)
                    if market_cap is not None:
                        break
        total_revenue = _safe(g("totalRevenue"))
        ebitda = _safe(g("ebitda"))
        free_cashflow = _safe(g("freeCashflow"))

        fcf_yield_pct: Optional[float] = None
        fcf_margin_pct: Optional[float] = None
        if free_cashflow and market_cap and market_cap > 0:
            fcf_yield_pct = round(free_cashflow / market_cap * 100, 4)
        if free_cashflow and total_revenue and total_revenue > 0:
            fcf_margin_pct = round(free_cashflow / total_revenue * 100, 4)

        de_raw = _safe(g("debtToEquity"))
        debt_to_equity = round(de_raw / 100, 4) if de_raw is not None else None

        week52_change = _pct(g("52WeekChange"))
        sp500_52wk_change = _pct(g("SandP52WeekChange"))
        rel_strength_vs_sp500: Optional[float] = None
        if week52_change is not None and sp500_52wk_change is not None:
            rel_strength_vs_sp500 = round(week52_change - sp500_52wk_change, 4)

        interest_coverage: Optional[float] = None
        try:
            fin: Any = ticker_obj.financials
            if fin is not None and not fin.empty:
                ie_rows = [
                    r for r in fin.index
                    if "interest" in str(r).lower() and "expense" in str(r).lower()
                ]
                if ie_rows:
                    ie_val: Any = fin.loc[ie_rows[0]].iloc[0]
                    ie = _safe(abs(float(ie_val)))
                    if ebitda and ie and ie > 0:
                        interest_coverage = round(ebitda / ie, 4)
        except Exception:
            pass

        shares_change_yoy_pct: Optional[float] = None
        try:
            shares_change_yoy_pct = shares_change_pct(ticker_obj.balance_sheet)
        except Exception:
            pass

        dividend_history: list[dict[str, Any]] = []
        try:
            divs: Any = ticker_obj.dividends
            if divs is not None and not divs.empty:
                divs_series = pd.Series(divs)
                divs_series.index = pd.to_datetime(divs_series.index)
                if divs_series.index.tz is not None:
                    # Local date, not UTC — a 1-January ASX dividend would otherwise
                    # be grouped into the previous year. Same defect as above.
                    divs_series.index = divs_series.index.tz_localize(None)
                by_year = divs_series.groupby(divs_series.index.year).sum()
                dividend_history = [
                    {"year": int(yr), "amount": round(float(amt), 4)}  # type: ignore[call-overload]
                    for yr, amt in by_year.items()
                ]
        except Exception:
            pass

        name_val: Optional[str] = str(g("longName") or g("shortName") or "") or None
        sector_val: Optional[str] = str(g("sector") or g("industryKey") or "") or None
        industry_val: Optional[str] = str(g("industry") or "") or None
        exchange_val: Optional[str] = str(g("exchange") or "") or None
        rec_val: Optional[str] = str(g("recommendationKey") or "") or None

        return normalise_fundamentals(FundamentalsSnapshot(
            ticker=ticker,
            name=name_val,
            sector=sector_val,
            industry=industry_val,
            market=market,
            currency=currency,
            financial_currency=financial_currency,
            exchange=exchange_val,
            market_cap=market_cap,
            gross_margin=_pct(g("grossMargins")),
            operating_margin=_pct(g("operatingMargins")),
            net_margin=_pct(g("profitMargins")),
            roe=_pct(g("returnOnEquity")),
            roa=_pct(g("returnOnAssets")),
            ebitda_margin=_pct(g("ebitdaMargins")),
            pe=_safe(g("trailingPE")),
            forward_pe=_safe(g("forwardPE")),
            peg=_safe(g("pegRatio")),
            price_to_book=_safe(g("priceToBook")),
            price_to_sales=_safe(g("priceToSalesTrailing12Months")),
            ev_to_ebitda=_safe(g("enterpriseToEbitda")),
            ev_to_revenue=_safe(g("enterpriseToRevenue")),
            revenue_growth_yoy=_pct(g("revenueGrowth")),
            earnings_growth_yoy=_pct(g("earningsGrowth")),
            total_revenue=total_revenue,
            total_debt=_safe(g("totalDebt")),
            total_cash=_safe(g("totalCash")),
            debt_to_equity=debt_to_equity,
            current_ratio=_safe(g("currentRatio")),
            quick_ratio=_safe(g("quickRatio")),
            interest_coverage=interest_coverage,
            free_cashflow=free_cashflow,
            operating_cashflow=_safe(g("operatingCashflow")),
            fcf_yield_pct=fcf_yield_pct,
            fcf_margin_pct=fcf_margin_pct,
            ebitda=ebitda,
            # yfinance now returns dividendYield already in percent units (e.g.
            # 0.35 = 0.35%, 3.20 = 3.20%) -- NOT a fraction. Use _safe (no x100);
            # _pct would over-scale it 100x (AAPL 0.35->35%, BHP 3.20->320%).
            dividend_yield_pct=_safe(g("dividendYield")),
            payout_ratio_pct=_pct(g("payoutRatio")),
            shares_change_yoy_pct=shares_change_yoy_pct,
            short_pct_of_float=_pct(g("shortPercentOfFloat")),
            short_ratio=_safe(g("shortRatio")),
            insider_ownership_pct=_pct(g("heldPercentInsiders")),
            institution_ownership_pct=_pct(g("heldPercentInstitutions")),
            analyst_target_price=_safe(g("targetMeanPrice")),
            analyst_low_price=_safe(g("targetLowPrice")),
            analyst_high_price=_safe(g("targetHighPrice")),
            analyst_recommendation=rec_val,
            num_analyst_opinions=_safe_int(g("numberOfAnalystOpinions")),
            week52_high=_safe(g("fiftyTwoWeekHigh")),
            week52_low=_safe(g("fiftyTwoWeekLow")),
            week52_change_pct=week52_change,
            sp500_52wk_change_pct=sp500_52wk_change,
            rel_strength_vs_sp500=rel_strength_vs_sp500,
            beta=_safe(g("beta")),
            dividend_history=dividend_history,
        ))


# Shares OUTSTANDING first, issued only as a fallback, and never a dollar row.
_SHARE_COUNT_ROWS = ("Ordinary Shares Number", "Share Issued")


def shares_change_pct(bs: Any) -> Optional[float]:
    """Year-on-year change in the share count, in percent, from an annual balance sheet.

    ⚠️ Read "Ordinary Shares Number" (shares OUTSTANDING), not "Share Issued". Shares a
    company buys back go into treasury and stay ISSUED, so the issued count does not move
    on a buyback: 128 stocks read exactly 0.0% and 81 of them had in fact changed their
    share count; across the universe 193 had the wrong sign (beta review B-34,
    measured 2026-10-03). "Share Issued" is kept only for a sheet without the
    outstanding row. The old last resort — any row containing "common stock" — was a
    DOLLAR amount (par value or equity), so it is gone: no figure beats a figure in the
    wrong unit (CLAUDE.md 11aa).
    """
    if bs is None or getattr(bs, "empty", True) or bs.shape[1] < 2:
        return None
    for name in _SHARE_COUNT_ROWS:
        if name not in bs.index:
            continue
        now, prev = bs.loc[name].iloc[0], bs.loc[name].iloc[1]
        try:
            s_now, s_prev = float(now), float(prev)
        except (TypeError, ValueError):
            continue
        if np.isnan(s_now) or np.isnan(s_prev) or s_prev == 0:
            continue
        return round((s_now - s_prev) / abs(s_prev) * 100, 4)
    return None

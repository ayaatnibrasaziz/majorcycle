"""Two silent defects found on 2026-12-08, each tested by reproducing it.

News: Yahoo's per-ticker news call began raising in late September 2026. The
provider swallowed the error and returned nothing, the refresh keeps the stored
list on an empty fetch, and every headline on the site aged for ten weeks.

Statements: every value was rounded to 0 places, so Apple's earnings per share
were stored as 9, 7, 6, 6 and every tax rate as 0.

yfinance is fully mocked. No network.
"""
from typing import Any
from unittest.mock import MagicMock, PropertyMock, patch

import pandas as pd

from analytics.providers.yfinance_provider import YFinanceProvider, _is_small_unit_row

_YF = "analytics.providers.yfinance_provider.yf"


def _story(title: str, related: Any, ts: int = 1796600000) -> dict[str, Any]:
    item: dict[str, Any] = {
        "title": title,
        "link": f"https://example.com/{title.replace(' ', '-')}",
        "publisher": "Reuters",
        "providerPublishTime": ts,
    }
    if related is not None:
        item["relatedTickers"] = related
    return item


def _search(news: list[dict[str, Any]], quotes: list[dict[str, Any]]) -> MagicMock:
    result = MagicMock()
    result.news = news
    result.quotes = quotes
    return result


def _ticker_whose_news_raises() -> MagicMock:
    ticker = MagicMock()
    type(ticker).news = PropertyMock(side_effect=RuntimeError("YAHOO! FINANCE IS CURRENTLY DOWN!"))
    return ticker


class TestNewsFallback:
    def test_the_incident_news_call_raises_and_search_still_delivers(self) -> None:
        with patch(_YF) as yf:
            yf.Ticker.return_value = _ticker_whose_news_raises()
            yf.Search.return_value = _search([_story("Apple ships", ["AAPL"])], [])
            items = YFinanceProvider().fetch_news("AAPL")
        assert [i.title for i in items] == ["Apple ships"]
        assert items[0].source == "Reuters"
        assert items[0].published_at.startswith("2026-12-")

    def test_a_working_news_call_is_used_and_search_is_not_asked(self) -> None:
        """The control: when Yahoo repairs the call, we go back to it."""
        with patch(_YF) as yf:
            yf.Ticker.return_value.news = [_story("Direct", None)]
            items = YFinanceProvider().fetch_news("AAPL")
            yf.Search.assert_not_called()
        assert [i.title for i in items] == ["Direct"]

    def test_a_suffixed_ticker_is_searched_again_by_company_name(self) -> None:
        """Searching "CBA.AX" finds the company and one old story, or none.
        The name finds the rest. Merged, newest first, nothing twice."""
        old = _story("Old CBA story", ["CBA.AX"], ts=1790000000)
        by_ticker = _search([old], [
            {"symbol": "CBA.L", "longname": "Wrong Company"},
            {"symbol": "CBA.AX", "longname": "Commonwealth Bank of Australia"},
        ])
        by_name = _search([_story("CBA lifts dividend", ["CBA.AX"]), old], [])
        with patch(_YF) as yf:
            yf.Ticker.return_value = _ticker_whose_news_raises()
            yf.Search.side_effect = [by_ticker, by_name]
            items = YFinanceProvider().fetch_news("CBA.AX")
            assert yf.Search.call_args_list[1].args[0] == "Commonwealth Bank of Australia"
        assert [i.title for i in items] == ["CBA lifts dividend", "Old CBA story"]

    def test_a_full_ticker_search_is_not_followed_by_a_second_call(self) -> None:
        """The control: most US tickers answer in one call, and must stay one."""
        full = [_story(f"Story {i}", ["AAPL"], ts=1796600000 - i) for i in range(10)]
        with patch(_YF) as yf:
            yf.Ticker.return_value = _ticker_whose_news_raises()
            yf.Search.return_value = _search(full, [{"symbol": "AAPL", "longname": "Apple Inc."}])
            items = YFinanceProvider().fetch_news("AAPL")
            assert yf.Search.call_count == 1
        assert len(items) == 10

    def test_stories_about_other_companies_are_dropped(self) -> None:
        """A name search returns neighbours too. Only tagged stories are kept:
        the local symbol or the bare one, never an unrelated ticker."""
        news = [
            _story("BHP taps Worley", ["BHP", "WOR.AX"]),
            _story("BHP local tag", ["BHP.AX"]),
            _story("Rio Tinto results", ["RIO.AX", "RIO"]),
            _story("Untagged story", None),
        ]
        with patch(_YF) as yf:
            yf.Ticker.return_value = _ticker_whose_news_raises()
            yf.Search.return_value = _search(news, [])
            titles = [i.title for i in YFinanceProvider().fetch_news("BHP.AX")]
        assert titles == ["BHP taps Worley", "BHP local tag", "Untagged story"]

    def test_stories_tagged_with_the_other_listing_count(self) -> None:
        """Found live 2026-12-09: CN Rail's stories are tagged CNI, never
        CNR.TO, so it kept September's news. A listing Yahoo names with the
        SAME company name counts; one with another name (Tesla, returned by a
        Lowe's name search) never does."""
        by_ticker = _search([], [
            {"symbol": "CNR.TO", "longname": "Canadian National Railway Company"},
        ])
        by_name = _search(
            [
                _story("CN record grain", ["CNI"]),
                _story("Tesla slips", ["TSLA"]),
            ],
            [
                {"symbol": "CNI", "longname": "Canadian National Railway Company"},
                {"symbol": "CNR.TO", "longname": "Canadian National Railway Company"},
                {"symbol": "TSLA", "longname": "Tesla, Inc."},
            ],
        )
        with patch(_YF) as yf:
            yf.Ticker.return_value = _ticker_whose_news_raises()
            yf.Search.side_effect = [by_ticker, by_name]
            titles = [i.title for i in YFinanceProvider().fetch_news("CNR.TO")]
        assert titles == ["CN record grain"]

    def test_both_sources_failing_returns_nothing_rather_than_raising(self) -> None:
        with patch(_YF) as yf:
            yf.Ticker.return_value = _ticker_whose_news_raises()
            yf.Search.side_effect = RuntimeError("search is down too")
            assert YFinanceProvider().fetch_news("AAPL") == []

    def test_one_malformed_story_does_not_cost_the_rest(self) -> None:
        bad = _story("Bad time", ["AAPL"])
        bad["providerPublishTime"] = "not a number"
        with patch(_YF) as yf:
            yf.Ticker.return_value = _ticker_whose_news_raises()
            yf.Search.return_value = _search([bad, _story("Good", ["AAPL"])], [])
            titles = [i.title for i in YFinanceProvider().fetch_news("AAPL")]
        assert titles == ["Good"]


class TestStatementPrecision:
    @staticmethod
    def _frame() -> pd.DataFrame:
        cols = pd.to_datetime(["2026-09-30", "2025-09-30"])
        return pd.DataFrame(
            {
                cols[0]: [8.98, 9.01, 0.156, 416161000000.4, 11_500_000_000.6],
                cols[1]: [7.46, 7.49, 0.241, 391035000000.0, float("nan")],
            },
            index=[
                "Diluted EPS", "Basic EPS", "Tax Rate For Calcs",
                "Total Revenue", "Reconciled Depreciation",
            ],
        )

    def test_per_share_and_rate_rows_keep_their_decimals(self) -> None:
        out = YFinanceProvider()._extract_statement(self._frame())
        assert out["diluted_eps"] == [8.98, 7.46]
        assert out["basic_eps"] == [9.01, 7.49]
        assert out["tax_rate_for_calcs"] == [0.156, 0.241]

    def test_money_rows_are_still_whole_units(self) -> None:
        """The control: keeping decimals everywhere would also pass the test above."""
        out = YFinanceProvider()._extract_statement(self._frame())
        assert out["total_revenue"] == [416161000000.0, 391035000000.0]
        assert out["reconciled_depreciation"] == [11_500_000_001.0, None]

    def test_the_row_test_matches_whole_words(self) -> None:
        assert _is_small_unit_row("Diluted EPS")
        assert _is_small_unit_row("tax_rate_for_calcs")
        assert _is_small_unit_row("Dividend Per Share")
        # Whole words only: a money row is never matched by a fragment.
        assert not _is_small_unit_row("Reconciled Depreciation")
        assert not _is_small_unit_row("Operating Revenue")
        assert not _is_small_unit_row("Share Issued")

"""The nightly refresh writes only NEW or CHANGED price bars (2026-12-19).

Re-sending a month of identical bars every night cost ~20,000 row rewrites a day
and the Supabase Disk IO budget. The rule must never write FEWER rows than are
needed: a changed bar, a new bar and a full re-pull are all written, and a failed
read writes everything, as before.
"""

from __future__ import annotations

from typing import Any
from unittest.mock import MagicMock

from analytics.cron import daily_refresh as dr


def _bar(d: str, close: float, vol: int | None = 100) -> dict[str, Any]:
    return {
        "ticker": "AAPL",
        "date": d,
        "open": 1.0,
        "high": 2.0,
        "low": 0.5,
        "close": close,
        "volume": vol,
    }


def _client(stored: list[dict[str, Any]] | Exception) -> MagicMock:
    sb = MagicMock()
    q = sb.table.return_value.select.return_value.eq.return_value.gte.return_value.lte.return_value
    if isinstance(stored, Exception):
        q.execute.side_effect = stored
    else:
        q.execute.return_value.data = stored
    return sb


def _row(d: str, close: float, vol: int | None = 100) -> dict[str, Any]:
    # PostgREST returns numerics as JSON numbers; dates as text.
    return {"date": d, "open": 1, "high": 2, "low": 0.5, "close": close, "volume": vol}


def test_identical_bars_are_not_rewritten() -> None:
    bars = [_bar("2026-12-17", 10.0), _bar("2026-12-18", 11.0)]
    sb = _client([_row("2026-12-17", 10.0), _row("2026-12-18", 11.0)])
    assert dr._only_changed_bars(sb, "AAPL", bars) == []


def test_a_new_bar_and_a_changed_bar_are_written() -> None:
    bars = [_bar("2026-12-16", 9.0), _bar("2026-12-17", 10.5), _bar("2026-12-18", 11.0)]
    sb = _client([_row("2026-12-16", 9.0), _row("2026-12-17", 10.0)])
    out = dr._only_changed_bars(sb, "AAPL", bars)
    assert [b["date"] for b in out] == ["2026-12-17", "2026-12-18"]


def test_a_volume_appearing_counts_as_a_change() -> None:
    bars = [_bar("2026-12-18", 11.0, vol=500)]
    sb = _client([_row("2026-12-18", 11.0, vol=None)])
    assert len(dr._only_changed_bars(sb, "AAPL", bars)) == 1


def test_a_failed_read_writes_everything() -> None:
    bars = [_bar("2026-12-17", 10.0), _bar("2026-12-18", 11.0)]
    assert dr._only_changed_bars(_client(RuntimeError("timeout")), "AAPL", bars) == bars


def test_a_full_repull_is_written_whole_without_reading() -> None:
    bars = [
        _bar(f"2026-01-{(i % 28) + 1:02d}", float(i))
        for i in range(dr._SKIP_UNCHANGED_MAX_BARS + 1)
    ]
    sb = _client([])
    assert dr._only_changed_bars(sb, "AAPL", bars) == bars
    sb.table.assert_not_called()

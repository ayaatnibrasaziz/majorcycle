"""The screener's in-memory price packs (api/analyze.py `_prefetch_packs`, 2026-12-19).

A pack held in memory may be used ONLY at the version the database reports right
now, so a nightly refresh (which bumps the version) can never be answered with
yesterday's bars. And a failure must say "unknown" (None), sending every ticker to
the per-ticker read, never an empty dict that would drop them all (CLAUDE.md 11e).
"""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path
from types import ModuleType
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[2]
ANALYZE_PY = REPO_ROOT / "web" / "api" / "analyze.py"


def _load() -> ModuleType:
    spec = importlib.util.spec_from_file_location("mc_api_analyze_packs", ANALYZE_PY)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    sys.modules["mc_api_analyze_packs"] = module
    spec.loader.exec_module(module)
    return module


az = _load()


class FakeDb:
    """Answers the two statements `_prefetch_packs` sends, and records pack reads."""

    def __init__(self, versions: dict[str, int], fail: bool = False) -> None:
        self.versions = versions
        self.fail = fail
        self.pack_reads: list[list[str]] = []
        self._rows: list[tuple[Any, ...]] = []
        self.closed = False

    def cursor(self) -> FakeDb:
        return self

    def __enter__(self) -> FakeDb:
        return self

    def __exit__(self, *a: Any) -> None:
        return None

    def execute(self, sql: str, params: tuple, binary: bool = False) -> None:
        if self.fail:
            raise RuntimeError("connection reset")
        (tickers,) = params
        if "get_cycle_pack_versions" in sql:
            self._rows = [(t, self.versions[t]) for t in tickers if t in self.versions]
        else:
            self.pack_reads.append(list(tickers))
            self._rows = [(t, f"{t}@{self.versions[t]}".encode()) for t in tickers]

    def fetchall(self) -> list[tuple]:
        return self._rows

    def close(self) -> None:
        self.closed = True


def _with(db: FakeDb, monkeypatch: Any) -> None:
    monkeypatch.setattr(az, "_DIRECT_DISABLED", False)
    monkeypatch.setattr(az, "_direct_conn", lambda: db)
    az._PACK_CACHE.clear()


def test_a_second_request_reads_no_pack_bytes(monkeypatch: Any) -> None:
    db = FakeDb({"AAPL": 3, "MSFT": 5})
    _with(db, monkeypatch)
    assert az._prefetch_packs(["AAPL", "MSFT"]) == {"AAPL": b"AAPL@3", "MSFT": b"MSFT@5"}
    assert az._prefetch_packs(["AAPL", "MSFT"]) == {"AAPL": b"AAPL@3", "MSFT": b"MSFT@5"}
    assert db.pack_reads == [["AAPL", "MSFT"]], "the whole chunk in ONE read, then none"


def test_a_new_version_is_read_again(monkeypatch: Any) -> None:
    db = FakeDb({"AAPL": 3, "MSFT": 5})
    _with(db, monkeypatch)
    az._prefetch_packs(["AAPL", "MSFT"])
    db.versions["AAPL"] = 4  # the nightly refresh changed AAPL's bars
    assert az._prefetch_packs(["AAPL", "MSFT"]) == {"AAPL": b"AAPL@4", "MSFT": b"MSFT@5"}
    assert db.pack_reads[-1] == ["AAPL"]


def test_a_ticker_with_no_pack_is_left_to_the_per_ticker_path(monkeypatch: Any) -> None:
    db = FakeDb({"AAPL": 3})
    _with(db, monkeypatch)
    assert az._prefetch_packs(["AAPL", "NEWCO"]) == {"AAPL": b"AAPL@3"}


def test_a_failure_is_unknown_not_empty(monkeypatch: Any) -> None:
    db = FakeDb({"AAPL": 3}, fail=True)
    _with(db, monkeypatch)
    assert az._prefetch_packs(["AAPL", "MSFT"]) is None

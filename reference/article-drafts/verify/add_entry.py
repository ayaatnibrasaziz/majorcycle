"""Append one registry entry (TS object text read from a file) to the end of ARTICLES in web/lib/articles.ts.

    python -I add_entry.py <entry.ts>     (replaces the entry with the same slug if it is already there)
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
TS = ROOT / "web" / "lib" / "articles.ts"
entry = Path(sys.argv[1]).read_bytes().decode("utf-8").replace("\r\n", "\n").rstrip() + "\n"
slug = re.search(r"slug: '([^']+)'", entry).group(1)
s = TS.read_bytes().decode("utf-8").replace("\r\n", "\n")
end = s.index("] as const satisfies readonly Article[];")
at = s.find(f"\n  {{\n    slug: '{slug}',")
if 0 <= at < end:
    stop = s.index("\n  },\n", at) + len("\n  },\n")
    s = s[:at + 1] + entry + s[stop:]
else:
    s = s[:end] + entry + s[end:]
TS.write_bytes(s.encode("utf-8"))
print("added", slug)

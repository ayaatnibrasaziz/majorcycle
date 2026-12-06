"""Insert one article's body (from its checked draft, via md_to_tsx) into ARTICLE_BODIES.

    python -I wire_article.py <draft.md> <slug>      (replaces the slug's body if it is already there)

Writes bytes with LF line endings: Python's text mode on Windows would turn every line of content.tsx into CRLF.
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from md_to_tsx import convert  # noqa: E402

ROOT = Path(__file__).resolve().parents[3]
TSX = ROOT / "web" / "app" / "(public)" / "articles" / "content.tsx"
draft, slug = Path(sys.argv[1]), sys.argv[2]
body = convert(draft.read_text(encoding="utf-8"), slug)
s = TSX.read_bytes().decode("utf-8").replace("\r\n", "\n")
end = s.index("\n};\n\n/**\n * An article's figure")
start = s.find(f"\n  '{slug}': () => (")
if 0 <= start < end:
    nxt = re.search(r"\n  '[a-z0-9-]+': \(\) => \(", s[start + 1:end])
    stop = start + 1 + nxt.start() if nxt else end
    s = s[:start] + "\n" + body + s[stop:]
else:
    s = s[:end] + "\n" + body + s[end:]
TSX.write_bytes(s.encode("utf-8"))
print(f"wired {slug}: {body.count(chr(10)) + 1} lines")

#!/usr/bin/env python3
"""Writes hugo/static/data/gita-meaning.json: the English meaning of each verse for the
Gītā abhyāsa page, from A. Mahadeva Sastri's translation (1901) as drafted in the gita
repo (translations/mahadeva-sastri-1901/mahadeva-sastri-1901.md).

    scripts/gita_meaning.py ../gita

{"source": ..., "v": {"2.47": [text, group, unproofread]}}: group is the verses the book
translates together ("1.20-22"), or "" for one verse; unproofread is 1 while the block
still holds the draft's marks. The text is normalised for display (scripts/gita_meaning_norm.py):
names put right, the scans' disagreements settled, the English of 1901 made modern.
"""
import collections
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from gita_meaning_norm import normalise                    # noqa: E402

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT = REPO_ROOT / "hugo" / "static" / "data" / "gita-meaning.json"


def main(gita):
    src = Path(gita) / "translations" / "mahadeva-sastri-1901" / "mahadeva-sastri-1901.md"
    text = src.read_text(encoding="utf-8")
    # the book's own words, counted over both scans' readings: a word seen often is a real word
    vocab = collections.Counter(w.lower() for w in re.findall(r"(?<![^\s(\"'])[A-Za-z]+(?=[\s,.;:?!)\"']|$)", text))
    out = {}
    for label, body in re.findall(r"^## (\d+\.\d+(?:-\d+)?)\s*\n(.*?)(?=^## |^# |\Z)", text, re.M | re.S):
        t = re.sub(r"<!--.*?-->", "", body, flags=re.S)
        t = re.sub(r"\s+", " ", t).strip()
        if not t or "TODO" in t:
            continue
        rough = int("⟦" in t)
        t = normalise(t, vocab)
        ch, vs = label.split(".")
        a, b = (vs.split("-") + [vs])[:2]
        for v in range(int(a), int(b) + 1):
            out["%s.%d" % (ch, v)] = [t, label if b != a else "", rough]
    OUT.write_text(json.dumps({"source": "After A. Mahadeva Sastri, The Bhagavad-Gita with the commentary of "
                                         "Sri Sankaracharya, 2nd ed., Mysore 1901: normalised to modern English "
                                         "(draft, being proofread)",
                               "v": out}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("%d verses, %d still unproofread -> %s" % (len(out), sum(x[2] for x in out.values()), OUT))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "../gita")

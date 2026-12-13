#!/usr/bin/env python3
"""Writes hugo/static/data/gita-meaning.json: the English meaning of each verse for the
Gītā abhyāsa page, from A. Mahadeva Sastri's translation (1901) as drafted in the gita
repo (translations/mahadeva-sastri-1901/mahadeva-sastri-1901.md).

    scripts/gita_meaning.py ../gita

{"source": ..., "v": {"2.47": [text, group, unproofread]}}: group is the verses the book
translates together ("1.20-22"), or "" for one verse; unproofread is 1 while the block
still holds the draft's marks; of two readings the cleaner is shown meanwhile.
"""
import json
import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT = REPO_ROOT / "hugo" / "static" / "data" / "gita-meaning.json"


def cleaner(a, b):
    """Of two OCR readings, the one with fewer stray marks inside words (Dhritarash/ra, Sa;«jaya)."""
    bad = lambda x: len(re.findall(r"[^A-Za-z\s,.;:'\"()?!\-—]", x)) + len(re.findall(r"\w[;/^]\w", x)) * 2
    a, b = a.strip(), b.strip()
    return b if b and bad(b) < bad(a) else a


def main(gita):
    src = Path(gita) / "translations" / "mahadeva-sastri-1901" / "mahadeva-sastri-1901.md"
    text = src.read_text(encoding="utf-8")
    out = {}
    for label, body in re.findall(r"^## (\d+\.\d+(?:-\d+)?)\s*\n(.*?)(?=^## |^# |\Z)", text, re.M | re.S):
        t = re.sub(r"<!--.*?-->", "", body, flags=re.S)
        t = re.sub(r"\s+", " ", t).strip()
        if not t or "TODO" in t:
            continue
        rough = int("⟦" in t)
        t = t.replace(" ⟦…?⟧", "").replace("⟦…?⟧", "")
        t = re.sub(r"⟦([^|⟧]*)\|([^⟧]*)⟧", lambda m: cleaner(m.group(1), m.group(2)), t)
        t = re.sub(r"\s+([,;:\.\?!])", r"\1", re.sub(r"\s+", " ", t)).strip()
        ch, vs = label.split(".")
        a, b = (vs.split("-") + [vs])[:2]
        for v in range(int(a), int(b) + 1):
            out["%s.%d" % (ch, v)] = [t, label if b != a else "", rough]
    OUT.write_text(json.dumps({"source": "A. Mahadeva Sastri, The Bhagavad-Gita with the commentary of "
                                         "Sri Sankaracharya, 2nd ed., Mysore 1901 (draft, being proofread)",
                               "v": out}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("%d verses, %d still unproofread -> %s" % (len(out), sum(x[2] for x in out.values()), OUT))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "../gita")

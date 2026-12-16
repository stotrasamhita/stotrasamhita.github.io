#!/usr/bin/env python3
"""Writes hugo/static/data/gita-meaning.json: the English meaning of each verse for the
Gītā abhyāsa page, from A. Mahadeva Sastri's translation (1901) as drafted in the gita
repo (translations/mahadeva-sastri-1901/mahadeva-sastri-1901.md).

    scripts/gita_meaning.py ../gita

{"source": ..., "v": {"2.47": [text, group, state]}}: group is the verses the book
translates together ("1.20-22"), or "" for one verse; state is 2 if the meaning still shows
OCR errors or looks incomplete (listed in to-check.md beside the draft), 1 while the block
still holds the draft's marks. The text is normalised for display (scripts/gita_meaning_norm.py):
names put right and spelt in IAST (iast.tsv beside the draft), the scans' disagreements
settled, the English of 1901 made modern.
"""
import collections
import gzip
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from gita_meaning_norm import normalise, check, iast, read_iast                   # noqa: E402

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT = REPO_ROOT / "hugo" / "static" / "data" / "gita-meaning.json"


def main(gita):
    src = Path(gita) / "translations" / "mahadeva-sastri-1901" / "mahadeva-sastri-1901.md"
    text = src.read_text(encoding="utf-8")
    spell = read_iast(src.parent / "iast.tsv")      # the names in IAST, as listed beside the draft
    # the book's own words, counted over both scans' readings: a word seen often is a real word
    vocab = collections.Counter(w.lower() for w in re.findall(r"(?<![^\s(\"'])[A-Za-z]+(?=[\s,.;:?!)\"']|$)", text))
    # and an English word list (scripts/data/README.md), so a real word is never taken for an OCR error
    with gzip.open(REPO_ROOT / "scripts" / "data" / "english-words.txt.gz", "rt", encoding="utf-8") as f:
        for w in f.read().split():
            vocab[w] = max(vocab[w], 5)
    out = {}
    report = []
    for label, body in re.findall(r"^## (\d+\.\d+(?:-\d+)?)\s*\n(.*?)(?=^## |^# |\Z)", text, re.M | re.S):
        scan = re.search(r"<!-- (\S+) -->", body)
        t = re.sub(r"<!--.*?-->", "", body, flags=re.S)
        t = re.sub(r"\s+", " ", t).strip()
        ch, vs = label.split(".")
        a, b = (vs.split("-") + [vs])[:2]
        if not t or "TODO" in t:
            report.append((label, ["not found: copy it from the scan"], scan))
            continue
        rough = int("⟦" in t)
        t = normalise(t, vocab)
        why = check(t, int(b) - int(a) + 1, vocab)
        if why: report.append((label, why, scan))
        t = iast(t, spell)
        for v in range(int(a), int(b) + 1):
            out["%s.%d" % (ch, v)] = [t, label if b != a else "", 2 if why else rough]
    # the list for proofreading, beside the draft in the gita repo
    lines = ["# Verses to check", "",
             "Blocks of `mahadeva-sastri-1901.md` whose meaning, as the site normalises it (scripts/gita_meaning.py",
             "in stotrasamhita.github.io), still shows OCR errors or looks incomplete. Made by that script; fix the",
             "block in the draft, not here.", "",
             "%d of %d blocks." % (len(report), len(re.findall(r"^## \d", text, re.M))), ""]
    for label, why, scan in report:
        lines.append("- **%s**: %s%s" % (label, "; ".join(why), " ([scan](%s))" % scan.group(1) if scan else ""))
    (src.parent / "to-check.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    OUT.write_text(json.dumps({"source": "After A. Mahadeva Sastri, The Bhagavad-Gita with the commentary of "
                                         "Sri Sankaracharya, 2nd ed., Mysore 1901: normalised to modern English "
                                         "(draft, being proofread)",
                               "v": out}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("%d verses: %d to check, %d more unproofread -> %s; %d blocks in to-check.md" % (
        len(out), sum(x[2] == 2 for x in out.values()), sum(x[2] == 1 for x in out.values()), OUT, len(report)))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "../gita")

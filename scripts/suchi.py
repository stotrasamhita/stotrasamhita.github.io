#!/usr/bin/env python3
"""Writes hugo/content/suchi.md: which stotra for what, when and where, from
the tables of the book (stotra-sangrahah indices/phala.tsv, kala.tsv and
kshetra.tsv, read with that repository's scripts/phala.py). Laid out by
layouts/suchi.html.

    scripts/suchi.py --stotra-repo ../stotra-sangrahah

A stotra is matched to its page by source_file; one the site does not carry
yet is listed without a link. Correct the tables, never the page.
"""
import argparse
import json
import os
import re
import sys
from pathlib import Path

from manjari import CONTENT, site_pages

OUT = CONTENT / "suchi.md"
HEAD = {"phala": ("फलसूची", "By phala"), "kala": ("कालसूची", "By kāla"), "kshetra": ("क्षेत्रसूची", "By kṣetra")}
FRONT = {
    "title": "Stotras by phala, kāla and kṣetra",
    "iast": "Which stotra for what, when and where",
    "description": "Which stotra is recited for what, on which days and occasions, and for which kṣetras, with the verse that says so.",
    "layout": "suchi",
    "url": "/stotra-suchi/",
}
INTRO = """Where a stotra itself says what it is for, or when to recite it, the verse is quoted. Where it does not, the entry is marked: *prayer* (the stotra asks for it), *story* (told of the stotra) or *custom* (in use, or the deity’s own day, with no verse behind it). The same lists are printed at the end of स्तोत्रमहोदधिः ([Books](/major-books/#stotra-mahodadhi)). For the dates of the year, see the [calendar](https://adyatithi.github.io/)."""


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--stotra-repo", required=True, type=Path)
    repo = ap.parse_args().stotra_repo.resolve()
    pages = site_pages()
    sys.path.insert(0, str(repo / "scripts"))
    os.chdir(repo)
    import phala
    tables, unlinked = [], set()
    for name, (deva, en) in HEAD.items():
        rows, errors = phala.load(name)
        if errors:
            sys.exit("\n".join(errors))
        groups = []
        for key, sa, eng in phala.TABLES[name]:
            items = []
            for x in sorted((x for x in rows if x["heading"] == key), key=lambda x: (x["main"] != "*", x["evidence"] in ("custom", "story"))):
                src = x["ref"].split(":")[0]
                hit = pages.get(("stotra", src + ".tex"))
                if not hit:
                    unlinked.add(src)
                quote = re.sub(r"\s+", " ", re.sub(r"\\\w+|[{}~]", " ", x["quote"])).strip().rstrip("-")
                note = re.sub(r"(^|; )posted$", "", x["note"])
                item = {"t": x["title"], "url": hit[0] if hit else "", "e": "" if x["evidence"] == "verse" else x["evidence"], "q": quote, "n": note}
                items.append({k: v for k, v in item.items() if v})
            groups.append({"id": f"{name}-{key}", "deva": sa, "en": eng[:1].upper() + eng[1:], "items": items})
        tables.append({"id": name, "deva": deva, "en": en, "groups": groups})
    OUT.write_text(json.dumps({**FRONT, "tables": tables}, ensure_ascii=False, indent=1) + "\n\n" + INTRO + "\n", encoding="utf-8")
    print(f"{OUT.name}: {sum(len(g['items']) for t in tables for g in t['groups'])} entries" + (f"; not on the site yet: {', '.join(sorted(unlinked))}" if unlinked else ""))


if __name__ == "__main__":
    main()

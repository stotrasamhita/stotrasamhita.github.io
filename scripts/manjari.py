#!/usr/bin/env python3
"""Writes hugo/data/manjari.json: the reading order of the Stotra-mañjarī
volumes 1-4 (stotra-sangrahah compilations/stotramanjari/stotrasN.tex), each
text mapped to its page on this site, for the unlisted /stotramanjari-N/ pages
(layouts/manjari.html) and the "next in the volume" bar (assets/js/manjari.js).

    scripts/manjari.py --stotra-repo ../stotra-sangrahah

A text is matched to a page by its source_file. One the site does not carry
(a file kept only in the compilation folder) is listed without a link.
"""
import argparse
import json
import re
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
CONTENT = REPO_ROOT / "hugo" / "content"
OUT = REPO_ROOT / "hugo" / "data" / "manjari.json"
VOLUMES = (1, 2, 3, 4)
TOKEN = re.compile(r"\\addcontentsline\{toc\}\{chapter\}\{([^}]*)\}|\\input\{\"?([^}\"]+)\"?\}")
SECT = re.compile(r"\\(?:sect|chapt|dnsub)\{(?:\\fontspec\{[^}]*\})?\{?([^}]+)\}")


def site_pages():
    """source_file -> (url, title), for the stotra and namavali sections."""
    pages = {}
    for sec in ("stotra", "namavali"):
        for md in (CONTENT / sec).rglob("*.md"):
            if md.name == "_index.md":
                continue
            text = md.read_text(encoding="utf-8")
            if not text.startswith("{"):
                continue
            fm = json.loads(text[: text.index("\n}\n") + 2])
            if fm.get("layout") == "redirect" or not fm.get("source_file"):
                continue
            rel = md.relative_to(CONTENT).with_suffix("")
            slug = re.sub(r"[()]", "", fm.get("slug") or rel.parts[-1])    # Hugo leaves the brackets out of the address
            url = "/" + "/".join(rel.parts[:-1] + (slug,)) + "/"
            pages.setdefault((sec, fm["source_file"]), (url, fm["title"]))
    return pages


def volume(stotra_repo, n, pages):
    folder = stotra_repo / "compilations" / "stotramanjari"
    src = (folder / f"stotras{n}.tex").read_text(encoding="utf-8")
    src = "\n".join(l.split("%", 1)[0] if not l.lstrip().startswith("%") else "" for l in src.split("\n"))
    groups, items = [], []
    for m in TOKEN.finditer(src):
        if m.group(1):
            groups.append({"h": m.group(1).strip(), "items": []})
            continue
        path = m.group(2).strip()
        if not path.endswith(".tex"):
            path += ".tex"
        if "/stotras/" in path:
            key = ("stotra", path[path.index("stotras/"):])
        elif "namavali-manjari/" in path:
            key = ("namavali", path.split("namavali-manjari/", 1)[1])
        else:
            key = None   # in the compilation folder only
        hit = pages.get(key) if key else None
        if hit:
            item = {"url": hit[0], "t": hit[1]}
        else:
            f = (folder / path) if key is None else None
            t = ""
            if f and f.exists():
                m2 = SECT.search(f.read_text(encoding="utf-8"))
                t = m2.group(1).strip() if m2 else ""
            item = {"url": "", "t": t or Path(path).stem}
        if not groups:
            groups.append({"h": "", "items": []})
        groups[-1]["items"].append(item)
        items.append(item)
    groups = [g for g in groups if g["items"]]
    return {"n": n, "title": "स्तोत्रमञ्जरी-%s" % "०१२३४५६७८९"[n], "groups": groups,
            "order": [i["url"] for i in items if i["url"]]}


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--stotra-repo", required=True, type=Path)
    a = ap.parse_args()
    pages = site_pages()
    vols = [volume(a.stotra_repo, n, pages) for n in VOLUMES]
    OUT.write_text(json.dumps({str(v["n"]): v for v in vols}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    for v in vols:
        total = sum(len(g["items"]) for g in v["groups"])
        missing = [i["t"] for g in v["groups"] for i in g["items"] if not i["url"]]
        print(f"{v['title']}: {total} texts, {len(v['order'])} linked" + (f"; not on the site: {', '.join(missing)}" if missing else ""))


if __name__ == "__main__":
    main()

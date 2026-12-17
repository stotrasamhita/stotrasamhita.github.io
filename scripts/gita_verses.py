#!/usr/bin/env python3
"""Writes hugo/static/data/gita-verses.json for the Gītā abhyāsa page (/gita/abhyasa/,
layouts/abhyasa.html, assets/js/gita-abhyasa.js): every verse of the Gītā with its
chapter, number, speaker and four pādas, read from the chapter pages the sync wrote
(hugo/content/gita/gita/chapter-NN.md).

    scripts/gita_verses.py

An anuṣṭubh half-verse is one line on the page; it is cut into its two pādas after the
eighth syllable (ॐ counts as one):
- at the word break, when the syllable ends a word;
- when the next syllable opens with a cluster made in sandhi, after its first consonant,
  which ends the word before (the र् or स् of a visarga, a final त् or न्: दुर्बुद्धेर्|युद्धे,
  पुत्रास्|तथैव, अनारम्भान्|नैष्कर्म्यं; checked against the gita repo's word splits);
- otherwise inside the word, marked with a hyphen (वाक्य-|-मुवाच, where vākyam meets uvāca).
"""
import json
import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
SRC = REPO_ROOT / "hugo" / "content" / "gita" / "gita"
OUT = REPO_ROOT / "hugo" / "static" / "data" / "gita-verses.json"

CONS = "क-हक़-य़"
VOWEL = "अ-औॠॡ"
SIGN = "ा-ौॢॣ"           # vowel signs
VIRAMA = "्"
TAIL = "ऀ-ः"                        # candrabindu, anusvāra, visarga
SPEAKERS = ["धृतराष्ट्र उवाच", "सञ्जय उवाच", "अर्जुन उवाच", "श्रीभगवानुवाच"]
NUM = re.compile(r"\s*॥\s*([०-९]+)\s*॥\s*$")


def syllable_ends(s):
    """Index just after each syllable's vowel (and its anusvāra / visarga)."""
    ends, i, n = [], 0, len(s)
    while i < n:
        ch = s[i]
        if ch == "ॐ":                              # om: one syllable
            i += 1
        elif re.match("[" + VOWEL + "]", ch):
            i += 1
        elif re.match("[" + CONS + "]", ch):
            i += 1
            if i < n and s[i] == "़":
                i += 1
            if i < n and s[i] == VIRAMA:          # part of a cluster, no vowel of its own
                i += 1
                continue
            if i < n and re.match("[" + SIGN + "]", s[i]):
                i += 1
        else:
            i += 1
            continue
        while i < n and re.match("[" + TAIL + "]", s[i]):
            i += 1
        ends.append(i)
    return ends


def halves(line):
    """An anuṣṭubh half-verse line -> its two pādas."""
    ends = syllable_ends(line)
    if len(ends) < 14:
        return [line]
    cut = ends[7]
    rest = line[cut:]
    m = re.match("((?:[" + CONS + "]" + VIRAMA + ")*)\\s+", rest)   # a final consonant, then the word break
    if m:
        return [line[:cut + len(m.group(1))].strip(), rest[m.end():].strip()]
    if line[cut:cut + 1] == " ":
        return [line[:cut].strip(), rest.strip()]
    # a cluster made in sandhi: its first consonant ends the word before (a visarga's र्/स्/श्/ष्,
    # a final त्, न्, ...); the rest open the next pāda. A lone consonant before य or व may instead be
    # a vowel's sandhi inside the next word's syllable (ह्य from हि अ): kept whole, and reported
    c = re.match("[" + CONS + "]़?" + VIRAMA, rest)
    if c:
        nxt = rest[c.end():c.end() + 1]
        if nxt in ("य", "व") and c.group(0)[0] not in "रसशष":
            print("check the pāda break: %s | %s" % (line[:cut], rest), file=sys.stderr)
        else:
            return [line[:cut] + c.group(0), rest[c.end():]]
    # the pāda ends inside a word: the next pāda takes the consonants that open its syllable
    return [line[:cut] + "-", "-" + rest]


def chapter(path):
    text = path.read_text(encoding="utf-8")
    fm = json.loads(text[: text.index("\n}\n") + 2])
    name = fm["title"].split("—")[-1].strip()
    verses, speaker, pending = [], None, None
    for m in re.finditer(r'<p class="uvacha">(.*?)</p>|<div class="verse-block-wrapper"(?: id="([^"]*)")?[^>]*>(.*?)(?=<div class="verse-block-wrapper"|<p |$)',
                         text, re.S):
        if m.group(1) is not None:
            u = re.sub("<[^>]+>", "", m.group(1)).strip()
            speaker = SPEAKERS.index(u) if u in SPEAKERS else speaker
            continue
        lines = [re.sub("<[^>]+>", "", l).strip() for l in re.findall(r'<div class="line[^"]*"[^>]*>(.*?)</div>', m.group(3))]
        lines = [l for l in lines if l]
        if not lines:
            continue
        nm = NUM.search(lines[-1])
        if not nm:
            # a half-verse printed without a number opens the next verse, whose
            # other half another speaker says (1.21 हृषीकेशं तदा वाक्यमिदमाह महीपते ।
            # अर्जुन उवाच । सेनयोरुभयोर्मध्ये…; 1.28 कृपया परयाऽऽविष्टो…)
            pending = {"p": [p.rstrip("।").strip() for l in lines for p in halves(l)], "s": speaker, "id": m.group(2) or ""}
            continue
        lines[-1] = lines[-1][:nm.start()].rstrip()
        num = int("".join(str("०१२३४५६७८९".index(d)) for d in nm.group(1)))
        if len(lines) >= 4:
            padas = lines
        else:
            padas = [p for l in lines for p in halves(l)]
        padas = [p.rstrip("।").strip() for p in padas]
        if verses and verses[-1]["v"] == num:      # a verse printed in two blocks
            verses[-1]["p"] += padas
            continue
        verse = {"v": num, "s": speaker, "p": padas, "id": m.group(2) or ""}
        if pending:
            # "u": [the pāda where the speaker changes, the new speaker]
            verse = {"v": num, "s": pending["s"], "p": pending["p"] + padas, "id": pending["id"] or verse["id"]}
            if pending["s"] != speaker:
                verse["u"] = [len(pending["p"]), speaker]
            pending = None
        verses.append(verse)
    return name, verses


def main():
    chapters = []
    for path in sorted(SRC.glob("chapter-*.md")):
        name, verses = chapter(path)
        chapters.append({"n": int(path.stem.split("-")[1]), "name": name, "url": "/gita/gita/%s/" % path.stem, "verses": verses})
    data = {"speakers": [s.replace(" उवाच", "").replace("नुवाच", "न्") for s in SPEAKERS], "chapters": chapters}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    total = sum(len(c["verses"]) for c in chapters)
    print("gita-verses.json: %d chapters, %d verses" % (len(chapters), total))


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Writes hugo/static/data/gita-verses.json for the Gītā abhyāsa page (/gita/abhyasa/,
layouts/abhyasa.html, assets/js/gita-abhyasa.js): every verse of the Gītā with its
chapter, number, speaker and four pādas, read from the chapter pages the sync wrote
(hugo/content/gita/gita/chapter-NN.md).

    scripts/gita_verses.py [--gita-repo ../gita]

An anuṣṭubh half-verse is one line on the page; it is cut into its two pādas after the
eighth syllable (ॐ counts as one), and what sandhi joins there goes with the pāda before:
- at the word break, when the syllable ends a word;
- when a word's final consonant took the next word's opening vowel (वाक्यमिदमाह, vākyam idam
  āha), checked against the gita repo's word splits (words/gita-word-splits.csv): the
  consonant ends the pāda and the next opens with its vowel, वाक्यम् | इदमाह, बुद्धिर् | एकेह,
  स्याद् | आत्मतृप्तश्च, जिघ्रन्न् | अश्नन्;
- when the next syllable opens with a cluster made in sandhi, after its first consonant,
  which ends the word before (the र् or स् of a visarga, a final त् or न्: दुर्बुद्धेर्|युद्धे,
  पुत्रास्|तथैव, अनारम्भान्|नैष्कर्म्यं);
- before an avagraha: भावोऽन्यो | ऽव्यक्तो;
- otherwise inside the word, a compound's member or one word, marked with a hyphen
  (दुःखसंयोग-|-वियोगं, पर-|-मं); each is reported.
A verse's "j" lists the pādas the next one follows with no space, so the page can print the
line as the text does (वाक्यमिदमाह); without the word splits the vowel joins stay hyphenated.
"""
import argparse
import csv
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


def halves(line, words=None):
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
    # a consonant that ends a word, joined in sandhi to the vowel opening the next (वाक्यमिदमाह:
    # vākyam idam āha): checked against the word splits, it ends the pāda before, and the next
    # opens with its own vowel (वाक्यम् | इदमाह); the page joins them back as printed
    c = re.match("((?:[" + CONS + "]़?" + VIRAMA + ")*[" + CONS + "]़?)([" + SIGN + "]?)", rest)
    if c and words and joins(line[:cut] + c.group(1) + VIRAMA, MATRA[c.group(2)] + rest[c.end():], words):
        return [line[:cut] + c.group(1) + VIRAMA + JOIN, MATRA[c.group(2)] + rest[c.end():]]
    # a cluster made in sandhi: its first consonant ends the word before (a visarga's र्/स्/श्/ष्,
    # a final त्, न्, ...); the rest open the next pāda. A lone consonant before य or व may instead be
    # a vowel's sandhi inside the next word's syllable (ह्य from हि अ): kept whole, and reported
    c = re.match("[" + CONS + "]़?" + VIRAMA, rest)
    if c:
        nxt = rest[c.end():c.end() + 1]
        if nxt in ("य", "व") and c.group(0)[0] not in "रसशष":
            print("check the pāda break: %s | %s" % (line[:cut], rest), file=sys.stderr)
        else:
            return [line[:cut] + c.group(0) + JOIN, rest[c.end():]]
    if rest.startswith("ऽ"):                       # an elided a (भावोऽन्यो ऽव्यक्तो): the avagraha opens the pāda
        return [line[:cut] + JOIN, rest]
    # the pāda ends inside a word: the next pāda takes the consonants that open its syllable
    if words:
        print("pāda break inside a word: %s-|-%s" % (line[:cut], rest), file=sys.stderr)
    return [line[:cut] + "-", "-" + rest]


JOIN = "+"           # marks a pāda the next one follows without a space: the verse's "j"
MATRA = dict(zip(["", "ा", "ि", "ी", "ु", "ू", "ृ", "ॄ", "े", "ै", "ो", "ौ"], "अआइईउऊऋॠएऐओऔ"))
VOICE = {"द": "त", "ग": "क", "ड": "ट", "ब": "प", "ज": "त", "ल": "त"}


def stem(w):
    """A word without its final consonant, visarga or anusvāra: the part sandhi leaves alone."""
    return re.sub("(?:[" + CONS + "]़?" + VIRAMA + "|[ःं])$", "", w)


def joins(left, right, words):
    """Does left end, and right begin, with two words that follow each other in the verse?"""
    a, b = left.split()[-1], right.split()[0]
    end = a[-2]                                     # the consonant sandhi left (र्, द्, म्, ...)
    if a[:-2].endswith(end + VIRAMA):               # doubled after a short vowel (जिघ्रन्न् अश्नन्)
        a = a[:-2]
    for w1, w2 in zip(words, words[1:]):
        if not re.search("(?:[" + CONS + "]" + VIRAMA + "|[ःं])$", w1):
            continue
        last = w1[-1] if w1[-1] in "ःं" else w1[-2]
        ok = {"ः": end in "रसशष", "ं": end in "म", "्": False}.get(last) or VOICE.get(end, end) == VOICE.get(last, last) \
            or (end == "र" and last in "रः")
        # a word's opening vowel may have merged with the word before (जुष्टमस्वर्ग्यम्, योऽयम्)
        body = re.sub("^[" + VOWEL + "]", "", stem(w1))
        if ok and body and a[:-2].endswith(body) and b.startswith(stem(w2)[:3]):
            return True
    return False


def chapter(path, splits):
    n = int(path.stem.split("-")[1])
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
            pending = {"l": lines, "s": speaker, "id": m.group(2) or ""}
            continue
        lines[-1] = lines[-1][:nm.start()].rstrip()
        num = int("".join(str("०१२३४५६७८९".index(d)) for d in nm.group(1)))
        words = splits.get((n, num), [])
        # the half-verse a speaker began in the block before belongs to this verse
        before = [p for l in pending["l"] for p in halves(l, words)] if pending else []
        padas = before + (lines if len(lines) >= 4 else [p for l in lines for p in halves(l, words)])
        padas = [p.rstrip("।").strip() for p in padas]
        # "j": the pādas the next one follows in sandhi, with no space (दुर्बुद्धेर्|युद्धे, वाक्यम्|इदमाह)
        joined = [i for i, p in enumerate(padas) if p.endswith(JOIN)]
        padas = [p.rstrip(JOIN) for p in padas]
        if verses and verses[-1]["v"] == num:      # a verse printed in two blocks
            if joined:
                verses[-1]["j"] = verses[-1].get("j", []) + [i + len(verses[-1]["p"]) for i in joined]
            verses[-1]["p"] += padas
            continue
        verse = {"v": num, "s": speaker, "p": padas, "id": m.group(2) or ""}
        if pending:
            # "u": [the pāda where the speaker changes, the new speaker]
            verse = {"v": num, "s": pending["s"], "p": padas, "id": pending["id"] or verse["id"]}
            if pending["s"] != speaker:
                verse["u"] = [len(before), speaker]
            pending = None
        if joined:
            verse["j"] = joined
        verses.append(verse)
    return name, verses


def read_splits(gita_repo):
    """(chapter, verse) -> its words before sandhi, from the gita repo's words/gita-word-splits.csv."""
    path = gita_repo / "words" / "gita-word-splits.csv" if gita_repo else None
    if not path or not path.exists():
        print("no word splits (give --gita-repo): pādas joined in sandhi stay hyphenated", file=sys.stderr)
        return {}
    rows = list(csv.reader(path.open(encoding="utf-8")))[2:]
    return {(int(r[1]), int(r[2])): [w for w in r[3:] if w and w not in "।॥"] for r in rows if r[1:3] != ["", ""]}


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--gita-repo", type=Path, default=REPO_ROOT.parent / "gita",
                    help="a checkout of stotrasamhita/gita, for its word splits (default: ../gita)")
    splits = read_splits(ap.parse_args().gita_repo)
    chapters = []
    for path in sorted(SRC.glob("chapter-*.md")):
        name, verses = chapter(path, splits)
        chapters.append({"n": int(path.stem.split("-")[1]), "name": name, "url": "/gita/gita/%s/" % path.stem, "verses": verses})
    data = {"speakers": [s.replace(" उवाच", "").replace("नुवाच", "न्") for s in SPEAKERS], "chapters": chapters}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    total = sum(len(c["verses"]) for c in chapters)
    print("gita-verses.json: %d chapters, %d verses" % (len(chapters), total))


if __name__ == "__main__":
    main()

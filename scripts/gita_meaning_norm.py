"""Normalising Mahadeva Sastri's verse translations for display (used by gita_meaning.py):
the OCR's garbled names put right, the two scans' disagreements settled, and the English
of 1901 (thou art, hast thou, knowest) put into today's (you are, have you, know).
The proofreading draft in the gita repo keeps the book's own words; only the site's
copy is normalised, and says so."""
import re
import difflib

# names and terms in the translation, spelt as the book does (without diacritics)
NAMES = """Arjuna Krishna Partha Pritha Dhritarashtra Sanjaya Pandu Pandava Pandavas Kaunteya Kunti Bharata Bharatas
Dhananjaya Kesava Janardana Madhusudana Madhava Govinda Hrishikesa Gudakesa Achyuta Vasudeva Varshneya Yadava Kesi Madhu
Bhishma Drona Karna Kripa Bhima Duryodhana Yudhishthira Nakula Sahadeva Drupada Draupadi Virata Satyaki Yuyudhana
Dhrishtaketu Chekitana Kasi Purujit Kuntibhoja Saibya Yudhamanyu Uttamaujas Subhadra Abhimanyu Sikhandin Dhrishtadyumna
Asvatthaman Vikarna Jayadratha Somadatta Saumadatti Kuru Kurus Kurukshetra Kauravas Vrishnis Vrishni
Panchajanya Devadatta Paundra Anantavijaya Sughosha Manipushpaka Gandiva
Brahman Brahma Brahmana Brahmanas Brahmic Kshatriya Kshatriyas Vaisya Vaisyas Sudra Sudras
Sattva Sattvic Rajas Rajasic Tamas Tamasic Prakriti Purusha Purushottama Yoga Yogin Yogins Sankhya Sankhyas
Veda Vedas Vedic Rik Riks Saman Samans Yajus Gayatri Om Tat Sat Vishnu Indra Agni Vayu Varuna Yama Rudras Rudra Adityas Vasus
Maruts Asvins Gandharvas Yakshas Rakshasas Siddhas Rishis Rishi Asuras Devas Pitris Bhutas Prajapati Manu Manus Vivasvat
Ikshvaku Janaka Narada Asita Devala Vyasa Usanas Kapila Bhrigu Brihaspati Skanda Sankara Kubera Meru Himalaya Asvattha
Airavata Uchchaisravas Vasuki Ananta Aryaman Prahlada Garuda Rama Makara Jahnavi Margasirsha Kandarpa Kamadhuk Chitraratha
Kshetra Kshetrajna Adhibhuta Adhidaiva Adhidaivata Adhiyajna Adhyatma Akshara Avyakta Isvara Atman Mahatman Mahatmans
Dharma Adharma Svarga Maya Manas Buddhi Ahamkara Nirvana Sannyasa Sannyasin Hari Mahesvara Visvarupa Devatas""".split()
# right as they are, though near a name: never to be 'corrected'
KEEP = """Guru Gurus Amrita Vaisvanara Danavas Daityas Sadhyas Suras Kama Vasava Vedanta Mahadeva Saint Paths Kshetras Yogas
Uttamaujas Bhoja Marichi Diti Parantapa Visvas Ushmapas Matrikas Pretas Kauravas Achyuta Purushottama Janaka Vedanta Sama Maya Yoga-Maya""".split()
NAMESET = set(NAMES) | set(KEEP)
LOW = {re.sub(r"[^a-z]", "", n.lower()): n for n in NAMES + KEEP}
TERMS = "kratu prana pranayama pinda tyaga brahmanas rishis yajna mantra maharatha maharathas samsara sannyasa sannyasin akasa asat sat guna gunas buddhi manas".split()
FIX = {"T^ik": "Rik", "FiVidns": "Pandu's", "Pkndu": "Pandu", "P&wrfava": "Pandava", "Pjlwrfavas": "Pandavas", "Oiii": "Om",
       "Aladhusudana": "Madhusudana", "Brglhmanas": "Brahmanas", "Br4hmana": "Brahmana", "Brcihma": "Brahma",
       "S22": "see", "Lsvara": "Isvara", "Vish;Ri": "Vishnu", "rAni/avas": "Pandavas", "tl\\c": "the", "tl\\o": "the", "saj^cs": "sages", "M&y&": "Maya", "iishis": "Rishis", "ivishis": "Rishis", "iiharata": "Bharata", "kratii": "kratu", "pervadcst": "pervade", "Immeasureable": "Immeasurable",
       "Dhntar4shras": "Dhritarashtra's", "Dhritarsl,shra's": "Dhritarashtra's", "Dhritarfitshto": "Dhritarashtra",
       "Dlmtar&sh/ra": "Dhritarashtra", "intelHgence": "intelligence", "sa;;zkara": "sankara", "cuhninates": "culminates",
       "perfectionwin": "perfection", "Adhibiita": "Adhibhuta", "sawnysa": "sannyasa", "Tfi,masic": "Tamasic", "wricked": "wicked", "tiio": "the", "ssers": "seers", "(suchy": "(such)", "truthknower": "truth-knower", "Tik": "Rik", "p\\)idsi": "pinda", "M^tnkas": "Matrikas", "sai;c": "sage",
       "Stldra": "Sudra", "*A'": "'A'", "Vish«u*s": "Vishnu's", "'^ho": "Who", "gu7;a": "guna", "1)^": "be", "dvanAva": "dvandva", "scripture-hiw": "scripture-law"}
GARB = re.compile(r"[^A-Za-z'\-]")

def fixname(w, vocab):
    """A word as written, or the name it is a garbled spelling of (keeping 's)."""
    core = re.match(r"^([\"'(]*)(.*?)([\"'),.;:?!]*)$", w)
    pre, body, post = core.groups()
    poss = ''
    if body.endswith("'s"): body, poss = body[:-2], "'s"
    if body in FIX: return pre + FIX[body] + poss + post
    if not body or body in NAMESET or ',' in body or (('-' in body or body[:1].islower()) and not GARB.search(body.replace('-', ''))): return w
    if body in ('LUST', 'WRATH'): return w
    if body in FIX: return pre + FIX[body] + poss + post
    if re.match(r"^[i/][?^]", body):                        # i?ishis: the italic R of Rishis
        body = 'R' + body[2:]
        if body in NAMESET: return pre + body + poss + post
    if '-' in body and GARB.search(body.replace('-', '')):  # S&ma-Veda, Yoga-M&y&: each part
        return pre + '-'.join(re.sub(r"[,.]$", "", fixname(x, vocab)) for x in body.split('-')) + poss + post
    if body[:1].islower():                                   # pra»a, yaj»a: only to a term, else as it is
        alt = re.sub(r"[^a-z]", "", re.sub(r"[/;«»^]", "n", body.lower().replace('&', 'a')))
        m = difflib.get_close_matches(alt, TERMS, n=1, cutoff=0.75)
        return pre + m[0] + poss + post if m else w
    plain = body.replace('-', '')
    odd = bool(GARB.search(plain)) or (plain[:1].isupper() and vocab.get(plain.lower(), 0) < 3)
    if not odd: return w
    key = re.sub(r"[^a-z]", "", plain.lower())
    if len(key) < 3: return w
    # the book's italic n, t, d (ṇ ṭ ḍ) come out of the OCR as w, /, ;, « and the like
    alt = re.sub(r"[^a-z]", "", re.sub(r"[/;«»^&]", "n", plain.lower()).replace("w", "n"))
    # a word of plain letters must be very near a name (Karwa, Pkndu); one with the scan's specks, near enough
    cut = 0.72 if GARB.search(plain) else 0.8
    m = difflib.get_close_matches(key, list(LOW), n=1, cutoff=cut) or difflib.get_close_matches(alt, list(LOW), n=1, cutoff=cut)
    return pre + LOW[m[0]] + poss + post if m else w

# archaic English, word by word: forms used with thou, and the -eth of the third person
WITH_THOU = {'art': 'are', 'hast': 'have', 'wast': 'were', 'wert': 'were', 'dost': 'do', 'didst': 'did', 'canst': 'can',
             'couldst': 'could', 'wouldst': 'would', 'shouldst': 'should', 'mayest': 'may', 'mayst': 'may',
             'mightest': 'might', 'shalt': 'shall', 'wilt': 'will', 'seest': 'see', 'doest': 'do', 'oughtest': 'ought',
             'hadst': 'had', 'knowest': 'know', 'goest': 'go', 'sayest': 'say', 'speakest': 'speak', 'beest': 'are'}
IMPER = ("know hear see fight arise be behold abandon take learn tell perform cast yield seek resort give look act become "
         "listen understand fix remember worship mark practise rest abide renounce conquer slay go devote offer come stand "
         "dwell think meditate engage strive enjoy attain").split()
OLD = {'whoso': 'whoever', 'unto': 'to', 'oughtst': 'ought', 'oughtest': 'ought', 'oughtes': 'ought', 'thinkest': 'think', 'methinks': 'I think'}
ETH = {'hath': 'has', 'doth': 'does', 'saith': 'says', 'goeth': 'goes'}
PRON = {'thou': 'you', 'thee': 'you', 'thy': 'your', 'thine': 'your', 'ye': 'you', 'thyself': 'yourself', 'yourselves': 'yourselves'}

def case(src, new): return new[:1].upper() + new[1:] if src[:1].isupper() else new

def after_you(out):
    """The word before, adverbs aside, is you (or thou, already made you)."""
    prev = [x.strip(' "\'(') for x in out if x.strip()]
    prev = [x for x in prev if x.lower() not in ('not', 'also', 'verily', 'then', 'now', 'ever', 'still')]
    return bool(prev) and prev[-1].lower() in ('you', 'yourself')


def modern(t, vocab):
    words = re.split(r"(\s+)", t)
    out = []
    for i, w in enumerate(words):
        m = re.match(r"^([\"'(]*)([A-Za-z]+)(.*)$", w)
        if not m: out.append(w); continue
        pre, x, post = m.groups(); lx = x.lower()
        new = None
        if lx in OLD:
            new = OLD[lx]
        elif lx in PRON:
            new = PRON[lx]
            if lx == 'thine' and re.match(r"^[,.;:!?)]", post or '') : new = 'yours'
        elif lx in WITH_THOU or lx in ETH:
            new = WITH_THOU.get(lx) or ETH[lx]
            if lx == 'art' and not re.search(r"\b(thou|Thou|thee|Thee|you|You)\b", ' '.join(words[max(0, i - 6):i + 4])): new = None
        elif lx.endswith('est') and len(lx) > 5 and after_you(out):        # knowest, givest, after thou
            b = lx[:-3]
            for base in (b, b + 'e', b[:-1] if len(b) > 2 and b[-1] == b[-2] else None):
                if base and vocab.get(base, 0) >= 3: new = base; break
            if not new: new = b + 'e' if re.search(r"[^aeiou][cgsvz]$|[aeiou][rs]$|is$", b) and not b.endswith('ss') else b
        elif re.fullmatch(r"[a-z]{3,}eth", lx) and lx not in vocab:            # goeth, knoweth
            for base in (lx[:-3], lx[:-3] + 'e'):
                if vocab.get(base, 0) >= 3: new = base + ('es' if base.endswith(('s', 'sh', 'ch', 'x', 'o')) else 's'); break
        out.append(pre + case(x, new) + post if new else w)
    return ''.join(out)

def suspects(t, vocab):
    """The words of t that look like the scan's errors: specks, stray letters, words the book never uses."""
    out = []
    for w in t.split():
        x = re.sub(r"^[\"'(]+|[\"'),.;:?!—–]+$", "", w)
        if x in ('&c', 'etc'): continue
        if not x or x in ('—', '–', '-'): 
            if re.fullmatch(r"[-.,;:'\"]{2,}", w): out.append(w)
            continue
        if GARB.search(x.replace('-', '')) or re.search(r"\d", x): out.append(w); continue
        if len(x) == 1 and x not in ('a', 'A', 'I', 'O'): out.append(w); continue
        if any(not real(p, vocab) for p in x.split('-') if p): out.append(w)
    return out

def real(w, vocab):
    """A word, a name, or a regular derivative of one (endeavouring, unmanliness, supportless, Pandu's)."""
    if w.endswith("'s"): w = w[:-2]
    if w in NAMESET or w.lower() in TERMS: return True
    lw = w.lower()
    if vocab.get(lw, 0) >= 2: return True
    forms = {lw.replace('our', 'or'), re.sub(r"is(e|ed|es|ing|ation)$", r"iz\1", lw), re.sub(r"ll(ed|ing|ous|er)$", r"l\1", lw),
             re.sub(r"([^aeiou])re$", r"\1er", lw)}
    for pre in ('un', 'in', 'non', 'self', 're', 'dis', 'well', 'ever', 'all', 'over', 'out'):
        if lw.startswith(pre) and len(lw) > len(pre) + 3: forms.add(lw[len(pre):])
    for suf, add in (('ness', ''), ('less', ''), ('ly', ''), ('ment', ''), ('ive', 'e'), ('ive', ''), ('ed', ''), ('ed', 'e'),
                     ('er', ''), ('er', 'e'), ('ers', ''), ('s', ''), ('es', ''), ('ing', ''), ('ing', 'e'), ('ising', 'ize')):
        for f in list(forms):
            if f.endswith(suf) and len(f) > len(suf) + 2: forms.add(f[:-len(suf)] + add)
    return any(vocab.get(f, 0) >= 2 for f in forms) or any(f in NAMESET for f in (w, w.capitalize()))

def settle(a, b, vocab):
    """Of the two scans' readings, the one with fewer suspect words (then the one with longer known words)."""
    a, b = a.strip(), b.strip()
    if not b: return a
    if not a: return b
    sa, sb = len(suspects(a, vocab)), len(suspects(b, vocab))
    if sa != sb: return a if sa < sb else b
    known = lambda s: sum(len(w) for w in re.findall(r"[A-Za-z]+", s) if vocab.get(w.lower(), 0) >= 2 or w in NAMESET)
    return b if known(b) > known(a) else a

# the OCR's usual confusions, tried one at a time on a word that is not a word
EDITS = [("ii", "u"), ("ii", "fi"), ("ii", "ti"), ("rn", "m"), ("tl", "ti"), ("li", "h"), ("h", "li"), ("hn", "lmi"), ("c", "e"),
         ("e", "c"), ("n", "o"), ("i", "l"), ("l", "i"), ("1", "l"), ("3", "e"), ("0", "o"), ("S", "s"), ("tt", "t")]

def repair(w, vocab):
    m = re.match(r"^([\"'(]*)([A-Za-z0-9]+)([\"'),.;:?!]*)$", w)
    if not m: return w
    pre, x, post = m.groups()
    if real(x, vocab) or len(x) < 3: return w
    if x.endswith('t') and real(x[:-1], vocab): return pre + x[:-1] + post      # a footnote dagger read as t
    for a, b in EDITS:
        i = x.find(a)
        while i >= 0:
            y = x[:i] + b + x[i + len(a):]
            if real(y, vocab) and (vocab.get(y.lower(), 0) >= 5 or y in NAMESET): return pre + y + post
            i = x.find(a, i + 1)
    return w

def check(t, n, vocab):
    """Why a normalised meaning (of n verses) still wants a look; empty if it reads clean."""
    why = []
    bad = suspects(t, vocab)
    if bad: why.append('OCR: ' + ' '.join(bad[:6]))
    if re.search(r"[\w-]$", t): why.append('may be cut short')
    if t[:1].islower(): why.append('starts mid-sentence')
    if len(t) < 45 * n: why.append('very short')
    if len(t) > 320 * n: why.append('may include commentary')
    return why

# a gloss of the commentary that the draft kept after the verse: a phrase of the verse, then ':' (OCR ';')
GLOSS = re.compile(r"(?<=[.?!]) (?:[A-Z][\w'\- ]{0,40}(?:[;:]| ?, etc\.)|Such being the case|Moreover|Wherefore\?|The reply follows|Why\?)")

def normalise(t, vocab):
    t = re.sub(r"⟦…\?⟧", "", t)
    t = re.sub(r"⟦([^|⟧]*)\|([^⟧]*)⟧", lambda m: settle(m.group(1), m.group(2), vocab), t)
    # stray marks of the scan: footnote signs, specks
    toks = []
    for w in t.split():
        if w in FIX: toks.append(FIX[w]); continue
        x = re.sub(r"[*^§■\[\]]", "", w).replace('}', ')')
        if re.search(r"[A-Za-z0-9,.;:?!—–\-()]", x): toks.append(x)
    t = ' '.join(toks)
    m = GLOSS.search(t)
    if m and m.start() > 40: t = t[:m.start()]
    t = re.sub(r"(?<!\w)0(?= [A-Z])", "O", t)                # 0 Arjuna
    t = re.sub(r"(?<=\s)[\*\^■§†‡]+(?=\s|$)", "", t)          # footnote marks
    t = ' '.join(fixname(w, vocab) for w in t.split())
    t = re.sub(r"\bMc\b", "Me", t)
    toks = []
    for w in t.split():
        core = w.strip('"\'(),.;:?!')
        if core in ('t', 'J', 'f', 'i', 'v') or (core == '' and w not in ('—', '–', '-', '"', "'")):   # daggers, specks
            if toks and re.search(r"[,.;:?!]$", w) and not re.search(r"[,.;:?!]$", toks[-1]): toks[-1] += w[-1]
            continue
        toks.append(repair(w, vocab))
    t = ' '.join(toks)
    t = re.sub(r"\b([Dd])o thou not\b", r"\1o not", t)        # do thou not grieve: do not grieve
    # the imperative with thou: know thou, do thou fight, be thou: know, fight, be
    t = re.sub(r"\b([Dd])o thou (\w)", lambda m: (m.group(2).upper() if m.group(1) == 'D' else m.group(2)), t)
    t = re.sub(r"\b(%s) (?:thou|ye)\b" % "|".join(IMPER + [w.capitalize() for w in IMPER]), r"\1", t)
    t = re.sub(r"\breflect\. thou\b", "reflect", t)
    t = re.sub(r"(\w)- (Yoga)\b", r"\1-\2", t)
    t = modern(t, vocab)
    if t.count('"') % 2: t = t.replace('"', '')
    t = re.sub(r'" (?=\w)', '"', t)
    t = re.sub(r"\s+([,;:\.\?!])", r"\1", re.sub(r"\s+", " ", t)).strip()
    t = re.sub(r'([.?!]")(?=[A-Z])', r"\1 ", t)
    return t


def read_iast(path):
    """The IAST list beside the draft (iast.tsv): {spelling, lowercased: IAST}."""
    m = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.strip() and not line.startswith("#"):
            a, b = line.split("\t")
            m[a.strip().lower()] = b.strip()
    return m


def iast(t, table):
    """Names and Sanskrit words in their IAST spelling (Krishna: Kṛṣṇa), whole words only,
    a capital at the start kept; each part of a hyphened word on its own (Sama-Veda)."""
    t = re.sub(r"Dhritarsl,shra", "Dhritarashtra", t)
    t = t.replace("Kunti-Bhoja", "Kuntibhoja")
    def one(m):
        w = m.group(0); x = table.get(w.lower())
        if not x: return w
        return x[:1].upper() + x[1:] if w[:1].isupper() else x[:1].lower() + x[1:]
    return re.sub(r"[A-Za-z]+", one, t)

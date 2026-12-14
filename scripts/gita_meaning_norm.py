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
Uttamaujas Matrikas Pretas Kauravas Achyuta Purushottama Janaka Vedanta Sama Maya Yoga-Maya""".split()
NAMESET = set(NAMES) | set(KEEP)
LOW = {re.sub(r"[^a-z]", "", n.lower()): n for n in NAMES + KEEP}
TERMS = "prana pranayama pinda tyaga brahmanas rishis yajna mantra maharatha maharathas samsara sannyasa sannyasin akasa asat sat guna gunas buddhi manas".split()
FIX = {"T^ik": "Rik", "FiVidns": "Pandu's", "Pkndu": "Pandu", "P&wrfava": "Pandava", "Pjlwrfavas": "Pandavas", "Oiii": "Om",
       "Aladhusudana": "Madhusudana", "Brglhmanas": "Brahmanas", "Br4hmana": "Brahmana", "Brcihma": "Brahma",
       "S22": "see", "Lsvara": "Isvara", "Vish;Ri": "Vishnu", "rAni/avas": "Pandavas", "tl\\c": "the", "tl\\o": "the", "saj^cs": "sages", "M&y&": "Maya", "p\\)idsi": "pinda", "M^tnkas": "Matrikas", "sai;c": "sage",
       "Stldra": "Sudra", "*A'": "'A'", "Vish«u*s": "Vishnu's", "'^ho": "Who", "gu7;a": "guna", "1)^": "be", "dvanAva": "dvandva", "scripture-hiw": "scripture-law"}
GARB = re.compile(r"[^A-Za-z'\-]")

def fixname(w, vocab):
    """A word as written, or the name it is a garbled spelling of (keeping 's)."""
    core = re.match(r"^([\"'(]*)(.*?)([\"'),.;:?!]*)$", w)
    pre, body, post = core.groups()
    poss = ''
    if body.endswith("'s"): body, poss = body[:-2], "'s"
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
OLD = {'whoso': 'whoever', 'unto': 'to', 'oughtst': 'ought', 'oughtest': 'ought'}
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

def settle(a, b, vocab):
    """Of the two scans' readings, the one whose words are more often real."""
    score = lambda s: sum(1 for w in s.split() if GARB.search(re.sub(r"^[\"'(]+|[\"'),.;:?!]+$", "", w).replace('-', ''))
                          or (re.sub(r"[^a-z]", "", w.lower()) not in vocab and fixname(w, vocab) == w and w[:1].isupper()))
    a, b = a.strip(), b.strip()
    return b if b and score(b) < score(a) else a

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
    return t

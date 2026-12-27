# -*- coding: utf-8 -*-
"""OCR 文本修复：把德语粘连词按词典切开、纠正变音（u→ü、B→ß 等）。
输入 _cards/_ocr/*.json（全量 OCR 结果）+ _ocr/_dict.json
输出 _cards/_ocr/fixed/*.json  {"f","pages","text":[...]}
"""
import json, os, re, glob, math, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
OC = os.path.join(ROOT, "_ocr")
OUT = os.path.join(OC, "fixed")
os.makedirs(OUT, exist_ok=True)

DICT = json.load(open(os.path.join(OC, "_dict.json"), encoding="utf-8"))
TOT = float(sum(DICT.values()))
MAXW = max(len(w) for w in DICT)
MINW = 2
PEN = 8.0

UML = {"u": "ü", "o": "ö", "a": "ä", "b": "ß", "i": "ü"}

def variants(w):
    yield w
    for i, ch in enumerate(w):
        if ch in UML:
            yield w[:i] + UML[ch] + w[i + 1:]

def best_candidate(w):
    best = None
    for v in variants(w):
        f = DICT.get(v)
        if f and (best is None or f > best[1]):
            best = (v, f)
    return best

def lookup(w):
    b = best_candidate(w)
    if not b:
        return None, False
    return b[0], b[0] != w

def part_cost(p):
    b = best_candidate(p)
    if not b:
        return None
    w, f = b
    if f < 20:
        return None
    if len(w) < 3 and f < 300:
        return None
    return -math.log(f / TOT), w

def segment(w):
    """把粘连词切成词典里有的词；返回 list 或 None"""
    n = len(w)
    best = [0.0] + [None] * n
    back = [None] * (n + 1)
    for i in range(1, n + 1):
        lo = max(0, i - MAXW)
        for j in range(lo, i - MINW + 1):
            if best[j] is None:
                continue
            pc = part_cost(w[j:i])
            if not pc:
                continue
            c, word = pc
            val = best[j] + c + PEN
            if best[i] is None or val < best[i]:
                best[i] = val
                back[i] = (j, word)
    if best[n] is None:
        return None
    parts = []
    i = n
    while i > 0:
        j, word = back[i]
        parts.append(word)
        i = j
    parts.reverse()
    if len(parts) > 5:
        return None
    return parts

SPLIT = re.compile(r"^([^\wÄÖÜäöüß]*)([A-Za-zÄÖÜäöüß]+)([^\wÄÖÜäöüß]*)$", re.UNICODE)
stats = {"tok": 0, "fixed_umlaut": 0, "split": 0, "unknown": 0}

def fix_token(tok):
    stats["tok"] += 1
    m = SPLIT.match(tok)
    if not m:
        return tok
    pre, core, post = m.groups()
    if len(core) < 2:
        return tok
    low = core.lower()
    w, changed = lookup(low)
    if w:
        if changed:
            stats["fixed_umlaut"] += 1
        if core[0].isupper():
            w = w[0].upper() + w[1:]
        return pre + w + post
    if len(core) >= 6:
        parts = segment(low)
        if parts and len(parts) > 1:
            stats["split"] += 1
            if core[0].isupper():
                parts[0] = parts[0][0].upper() + parts[0][1:]
            return pre + " ".join(parts) + post
    stats["unknown"] += 1
    return tok

def fix_text(t):
    if not t:
        return t
    return " ".join(fix_token(x) for x in t.split(" "))

def main():
    files = sorted(glob.glob(os.path.join(OC, "*.json")))
    files = [f for f in files if os.path.basename(f)[:2].isdigit()]
    only = set(sys.argv[1:])
    for f in files:
        name = os.path.basename(f)
        if only and name[:2] not in only:
            continue
        d = json.load(open(f, encoding="utf-8"))
        pages = [fix_text(t) for t in d["text"]]
        json.dump({"f": d["f"], "pages": d["pages"], "text": pages},
                  open(os.path.join(OUT, name), "w", encoding="utf-8"), ensure_ascii=False)
        print("fixed", name, d["f"][:50], flush=True)
    print("stats", stats)

if __name__ == "__main__":
    main()

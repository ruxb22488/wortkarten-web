# -*- coding: utf-8 -*-
"""用现有干净语料 + OCR 里带空格的词，建一个德语词频词典，用来给 OCR 粘连词分词、纠正变音。
干净语料优先；OCR 独有的词只在出现 ≥5 次、且没有更高频的变音写法时才收。
输出 _cards/_ocr/_dict.json  {word: freq}
"""
import json, os, re, glob, collections

ROOT = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(ROOT, "data")
tok = re.compile(r"[A-Za-zÄÖÜäöüß]+")

def add(c, txt, w=1):
    for x in tok.findall(txt or ""):
        c[x.lower()] += w

def variants(w):
    yield w
    for i, ch in enumerate(w):
        if ch in "uoabi":
            yield w[:i] + {"u": "ü", "o": "ö", "a": "ä", "b": "ß", "i": "ü"}[ch] + w[i + 1:]

def build():
    c = collections.Counter()
    LEX = json.load(open(os.path.join(D, "LEX.json"), encoding="utf-8"))
    for r in LEX:
        add(c, r[0] + " " + r[3], 3)
    lib = json.load(open(os.path.join(D, "LIBRARY.json"), encoding="utf-8"))
    for b in lib["books"]:
        add(c, b.get("text", ""), 2)
    for s in json.load(open(os.path.join(D, "SCENES.json"), encoding="utf-8")):
        for ln in s["lines"]:
            add(c, ln[1], 2)
    for g in json.load(open(os.path.join(D, "GRAM.json"), encoding="utf-8")):
        add(c, g["s"] + " " + " ".join(g["a"]), 2)
    for g in json.load(open(os.path.join(D, "GRAM_EXTRA.json"), encoding="utf-8")):
        add(c, json.dumps(g, ensure_ascii=False), 2)
    for lv, ts in json.load(open(os.path.join(D, "HANDBOOK.json"), encoding="utf-8")).items():
        for t in ts:
            add(c, re.sub(r"<[^>]+>", " ", t["body"]), 2)
    for v in json.load(open(os.path.join(D, "VIDEOS.json"), encoding="utf-8")):
        for w in v.get("gw", []) or []:
            add(c, w, 2)
    trusted = set(c)
    oc = collections.Counter()
    for f in glob.glob(os.path.join(ROOT, "_ocr", "*.json")):
        if os.path.basename(f).startswith("_"):
            continue
        d = json.load(open(f, encoding="utf-8"))
        for t in d.get("text", []):
            add(oc, t)
    added = 0
    for w, n in oc.items():
        if not (3 <= len(w) <= 28 and n >= 3):
            continue
        if w in c:
            c[w] += n
            continue
        if any(c.get(v, 0) > 3 * n for v in variants(w) if v != w):
            continue  # 只是变音写错的 OCR 词
        c[w] += max(1, n // 2)
        added += 1
    c = {w: n for w, n in c.items() if len(w) >= 2 and n >= 2 and re.fullmatch(r"[a-zäöüß]+", w)}
    json.dump(c, open(os.path.join(ROOT, "_ocr", "_dict.json"), "w", encoding="utf-8"), ensure_ascii=False)
    print("dict words:", len(c), "total freq", sum(c.values()), "ocr-only added", added)
    return c

if __name__ == "__main__":
    build()

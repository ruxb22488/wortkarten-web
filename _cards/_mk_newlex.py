# -*- coding: utf-8 -*-
"""从书（10 本文字版 + OCR 修复版）+ 例句里抽“词库里没有”的高频德语词，输出候选表。
用法：python _mk_newlex.py [topN]
输出 _cards/_newlex_candidates.txt  "词 频次"
"""
import json, os, re, glob, collections, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(ROOT, "data")
tok = re.compile(r"[A-Za-zÄÖÜäöüß]+")

STOP = set("""der die das den dem des ein eine einen einem einer eines und oder aber denn sondern
ich du er sie es wir ihr man mich dich sich uns euch ihnen ihm mir dir uns unser euer mein dein sein ihr
ist sind war waren wird werden wurde wurden hat haben hatte hatten kann können muss müssen will wollen
soll sollen darf dürfen mag mögen möchte möchte nicht kein keine keinen keinem keiner nichts
in im am an auf aus bei mit nach seit von vor zu zum zur für gegen ohne um über unter durch hinter neben zwischen
als wie wenn dass daß weil ob obwohl damit um zu doch auch noch schon nur so wie wo wann warum wieso weshalb
wer was welche welcher welches welchem welchen wem wen wessen dieser diese dieses diesem diesen jener jene
hier dort da dann nun jetzt heute gestern morgen immer nie niemals oft manchmal wieder sehr mehr viel viele
wenig wenige etwas nichts alles alle allem allen aller jemand niemand jeder jede jedes jedem jeden
hin her hoch runter rein raus auf ab ein aus los fest weiter zurück vorbei weg bei
the and for you are with that this have has had was were not from they them their there here what when which
who how why can could would should will shall may might must do does did done been being is are am an as at by
or if but so than then too very just also only into over under about after before between through during
of to in on up out off all any some more most other such no nor own same both each few many much
words word verb verbs noun nouns tense page pages week day days example examples list unit units
""".split())

def main():
    topn = int(sys.argv[1]) if len(sys.argv) > 1 else 600
    LEX = json.load(open(os.path.join(D, "LEX.json"), encoding="utf-8"))
    known = set()
    for r in LEX:
        for w in tok.findall(r[0] + " " + r[3]):
            known.add(w.lower())

    cnt = collections.Counter()
    lib = json.load(open(os.path.join(D, "LIBRARY.json"), encoding="utf-8"))
    for b in lib["books"]:
        if b.get("ocr"):
            continue  # 文字版书已经算过；OCR 版单独算
        for w in tok.findall(b.get("text", "")):
            cnt[w.lower()] += 1
    for f in sorted(glob.glob(os.path.join(ROOT, "_ocr", "fixed", "*.json"))):
        d = json.load(open(f, encoding="utf-8"))
        for t in d.get("text", []):
            for w in tok.findall(t):
                cnt[w.lower()] += 1
    for n in ("SCENES", "GRAM", "GRAM_EXTRA"):
        x = json.load(open(os.path.join(D, n + ".json"), encoding="utf-8"))
        for w in tok.findall(json.dumps(x, ensure_ascii=False)):
            cnt[w.lower()] += 1

    cand = []
    for w, n in cnt.items():
        if w in known or w in STOP or len(w) < 3 or n < 8:
            continue
        if not re.fullmatch(r"[a-zäöüß]+", w):
            continue
        cand.append((w, n))
    cand.sort(key=lambda kv: -kv[1])
    out = os.path.join(ROOT, "_newlex_candidates.txt")
    with open(out, "w", encoding="utf-8") as fh:
        for w, n in cand[:topn]:
            fh.write("%s %d\n" % (w, n))
    print("candidates", len(cand), "written", min(topn, len(cand)))
    print(" ".join("%s:%d" % (w, n) for w, n in cand[:120]))

if __name__ == "__main__":
    main()

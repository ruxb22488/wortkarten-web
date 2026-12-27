# -*- coding: utf-8 -*-
"""把补写的新词并入 LEX.json（已存在的词跳过）。"""
import json, os, sys, collections

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)
from _newlex1 import NOUNS1
from _newlex2 import NOUNS2
from _newlex3 import VERBS, ADJS, ADVERBS

P = os.path.join(ROOT, "data", "LEX.json")
LEX = json.load(open(P, encoding="utf-8"))
heads = {r[0] for r in LEX}
UNITS = json.load(open(os.path.join(ROOT, "data", "UNITS.json"), encoding="utf-8"))
uids = {u["id"] for u in UNITS}
TH = json.load(open(os.path.join(ROOT, "data", "THEMES.json"), encoding="utf-8"))
thids = set(TH.keys()) if isinstance(TH, dict) else {t["id"] for t in TH}
thids.add("general")  # build_data 里会补这个主题

added, skipped, bad = [], [], []

def push(row):
    if row[0] in heads:
        skipped.append(row[0]); return
    if row[5] not in uids or row[6] not in thids:
        bad.append((row[0], row[5], row[6])); return
    heads.add(row[0]); LEX.append(row); added.append(row[0])

for n in NOUNS1 + NOUNS2:
    push([n[0], n[1], n[2], n[3], n[4], n[5], n[6], n[7], "", "n", n[9]])
for v in VERBS:
    push([v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7], "", "v", v[8]])
for a in ADJS:
    push([a[0], "—", a[1], a[2], a[3], a[4], a[5], a[6], "", "adj", a[8]])
for a in ADVERBS:
    push([a[0], "—", a[1], a[2], a[3], a[4], a[5], a[6], "", "adv", a[8]])

json.dump(LEX, open(P, "w", encoding="utf-8"), ensure_ascii=False)
print("added", len(added), "skipped(existing)", len(skipped), "bad", len(bad))
if bad: print("BAD:", bad[:10])
print("LEX total", len(LEX))
print("pos:", collections.Counter(r[9] for r in LEX).most_common())
print("units now:", collections.Counter(r[5] for r in LEX if r[5] in uids).most_common(12))
print("added sample:", added[:10])

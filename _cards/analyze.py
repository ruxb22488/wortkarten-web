# -*- coding: utf-8 -*-
import json, io, collections, re

D = r"C:\Users\Administrator\Documents\deepseek-harness\default-workspace\_cards\data\\"
load = lambda n: json.load(io.open(D + n + ".json", encoding="utf-8"))
UNITS, LEX, GRAM, GX, SENT, HB = load("UNITS"), load("LEX"), load("GRAM"), load("GRAM_EXTRA"), load("SENTENCES"), load("HANDBOOK")

print("units", len(UNITS), "lex", len(LEX))
print("\n--- 单元 gram 名称（去重）---")
names = collections.Counter()
for u in UNITS:
    for g in u["gram"]:
        names[g] += 1
print(len(names), "distinct")
for n, c in names.most_common():
    print("  ", n, c)

print("\n--- HANDBOOK 标题 ---")
hb = []
for lvl in ["A1", "A2", "B1", "B2"]:
    for t in HB[lvl]:
        hb.append((lvl, t["t"]))
        print("  ", lvl, t["t"])
print("total handbook topics", len(hb))

print("\n--- GRAM topics ---")
gt = collections.Counter(g["t"] for g in GRAM)
print(len(gt), "distinct")
for n, c in gt.most_common():
    print("  ", n, c)

print("\n--- GRAM_EXTRA topics ---")
ge = collections.Counter(g.get("t") for g in GX)
for n, c in ge.most_common():
    print("  ", n, c)

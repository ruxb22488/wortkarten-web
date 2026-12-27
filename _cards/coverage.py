# -*- coding: utf-8 -*-
"""检查「单元语法点 → 手册专题 / 题库」的覆盖率，决定要补写哪些内容。"""
import json, io, collections

D = r"C:\Users\Administrator\Documents\deepseek-harness\default-workspace\_cards\data\\"
load = lambda n: json.load(io.open(D + n + ".json", encoding="utf-8"))
UNITS, GRAM, GX, HB = load("UNITS"), load("GRAM"), load("GRAM_EXTRA"), load("HANDBOOK")

hb_titles = [t["t"] for lvl in ("A1", "A2", "B1", "B2") for t in HB[lvl]]
q_topics = collections.Counter([g["t"] for g in GRAM] + [g.get("t") for g in GX])

names = sorted({g for u in UNITS for g in u["gram"]})

def fuzzy(name, pool):
    hits = [p for p in pool if name in p or p in name]
    return hits

print(f"{'单元语法点':16s} | 手册命中 | 题库命中")
print("-" * 70)
for n in names:
    h = fuzzy(n, hb_titles)
    q = [t for t in q_topics if t and (n in t or t in n)]
    flag = "" if (h or q) else "  <<< 空白"
    print(f"{n:16s} | {','.join(h)[:34]:34s} | {','.join(q)[:24]:24s}{flag}")

print("\n题库主题总数", len([t for t in q_topics if t]))

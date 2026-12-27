# -*- coding: utf-8 -*-
"""分类收尾：
   1) 扩展词库的 5904 条原始数据没有课程主题字段，无法可靠归类 → 一律标为 general（综合词汇）
      不再用关键词猜，避免给出错误分类。
   2) 给每个词补出「词类」，作为综合词汇内部的第二层分类（名词/动词/形容词/副词/短语/其他）。
"""
import json, io, os, collections

ROOT = r"C:\Users\Administrator\Documents\deepseek-harness\default-workspace"
D = os.path.join(ROOT, "_cards", "data") + "\\"
LEX = json.load(io.open(D + "LEX.json", encoding="utf-8"))

# ---------- 词类 ----------
pos_map = {}
for bk in ("a1", "a2", "b1", "b2"):
    d = json.load(io.open(os.path.join(ROOT, "_vocab", "worttag", bk + ".json"), encoding="utf-8"))
    for w in d["words"]:
        pos_map.setdefault(w[1], w[3])

def norm_pos(code):
    c = (code or "").strip().lower()
    if c.startswith("n"):          # nf / nm / nn / n
        return "n"
    if c == "v":
        return "v"
    if c in ("adj", "形容词"):
        return "adj"
    if c in ("adv", "副词"):
        return "adv"
    if c in ("phrase", "短语"):
        return "phrase"
    if c in ("prep", "conj", "pron", "num", "art", "det", "intj", "part",
             "介词", "连词", "代词", "数词", "冠词", "感叹词", "语气词"):
        return "other"
    return "other"

for r in LEX:
    while len(r) < 10:
        r.append("")
    r[9] = norm_pos(pos_map.get(r[0], ""))
    if r[5].startswith("X-"):
        r[6] = "general"          # 扩展词库：无课程主题

json.dump(LEX, io.open(D + "LEX.json", "w", encoding="utf-8"), ensure_ascii=False)

th = collections.Counter(r[6] for r in LEX)
pc = collections.Counter(r[9] for r in LEX if r[6] == "general")
print("总词", len(LEX))
print("课程主题覆盖（精讲词）", sum(v for k, v in th.items() if k != "general"))
print("综合词汇", th["general"])
print("综合词汇词类:", [(k, v) for k, v in pc.most_common()])
print()
print("各等级词数 × 词类：")
by = collections.defaultdict(collections.Counter)
for r in LEX:
    u = r[5]
    lvl = u[2:] if u.startswith("X-") else u.split("-")[0]
    by[lvl][r[9]] += 1
for lvl in ("A1", "A2", "B1", "B2"):
    print("  %s %s  合计 %d" % (lvl, dict(by[lvl]), sum(by[lvl].values())))

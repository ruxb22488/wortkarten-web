# -*- coding: utf-8 -*-
"""给每个词标一个「含义类别」。
   德语里词缀本身带含义（-bar 可…的、-los 无…的、-ung 动作/结果、-er 施事者…），
   所以按构词义分类 = 按词义类型分类，规则确定，6316 词全覆盖。
   输出：LEX.json 第 11 位 = 含义代码；MEANINGS.json = 类别表
"""
import json, io, os, re, collections

ROOT = r"C:\Users\Administrator\Documents\deepseek-harness\default-workspace"
D = os.path.join(ROOT, "_cards", "data") + "\\"
LEX = json.load(io.open(D + "LEX.json", encoding="utf-8"))

MEANINGS = [
    ("basic",      "基本词",        "📌", "没有典型派生词缀的词根词，德语最核心的一层：Haus、gehen、gut"),
    ("abstract",   "派生名词",      "🧩", "-ung / -heit / -keit / -schaft / -tion / -ismus / -ität / -nis：把动作、状态、性质变成名词"),
    ("person",     "人物名词",      "🧑", "-er / -ist / -ent / -ant / -ling：做这件事的人，Lehrer、Student、Journalist"),
    ("tool",       "工具器物",      "🔧", "-zeug / -mittel / -gerät / -maschine / -anlage：器具、设备、材料"),
    ("diminutive", "指小词",        "🐣", "-chen / -lein：小的……，Mädchen、Büchlein"),
    ("verb_sep",   "可分动词",      "↔️", "auf- / an- / aus- / ein- / mit- / vor- / zurück-：重音在前，从句里要拆开"),
    ("verb_insep", "不可分动词",    "🔗", "be- / er- / ver- / zer- / ent- / emp- / miss-：前缀不重读、不拆分"),
    ("adj_bar",    "-bar 可…的",    "✅", "trinkbar 可饮用的、machbar 可行的、trennbar 可分的"),
    ("adj_los",    "-los 无…的",    "🚫", "arbeitslos 失业的、sinnlos 无意义的、hoffnungslos 绝望的"),
    ("adj_voll",   "-voll / -reich 多…的", "🌟", "humorvoll 幽默的、erfolgreich 成功的、zahlreich 众多的"),
    ("adj_un",     "un- 否定",      "⛔", "unmöglich 不可能的、unruhig 不安的、unbekannt 未知的"),
    ("adj_suffix", "其他形容词后缀", "🎨", "-lich / -ig / -isch / -haft / -sam：性质形容词"),
    ("function",   "虚词",          "🔤", "介词、连词、代词、冠词、数词、语气词——句子的关节"),
    ("phrase",     "固定搭配",      "💬", "词组与惯用语，按整体记"),
]
META = {c: {"zh": z, "emoji": e, "desc": d} for c, z, e, d in MEANINGS}
ORDER = [c for c, _, _, _ in MEANINGS]

FUNC_MARK = ("代词", "介词", "连词", "冠词", "数词", "量词", "语气词", "感叹词", "小品词", "情态助词", "不定式助词")

SEP = ("auf", "ab", "an", "aus", "ein", "mit", "nach", "vor", "zu", "weg", "zurück",
       "zusammen", "fest", "frei", "teil", "statt", "kennen", "los", "fern", "heim",
       "hin", "her", "empor", "weiter", "durch", "über", "unter", "um", "wieder", "da")
INSEP = ("be", "ge", "er", "ver", "zer", "ent", "emp", "miss")

PERSON_MARK = ("人", "者", "员", "师", "家", "士", "工", "徒", "主", "长", "手", "兵", "官")

def base(t):
    t = re.sub(r"^(der|die|das)\s+", "", t or "").strip().lower()
    return t

def classify(r):
    term, gloss, pos = r[0], r[2] or "", r[9] or ""
    t = base(term)
    bare = re.sub(r"[^a-zäöüß]", "", t)

    if pos == "phrase":
        return "phrase"
    if pos in ("pron", "prep", "conj", "art", "num", "part", "det", "intj"):
        return "function"
    if pos != "n" and any(m in gloss for m in FUNC_MARK):
        return "function"

    if pos == "v":
        for p in sorted(INSEP, key=len, reverse=True):
            if bare.startswith(p) and len(bare) > len(p) + 2:
                return "verb_insep"
        for p in sorted(SEP, key=len, reverse=True):
            if bare.startswith(p) and len(bare) > len(p) + 2:
                return "verb_sep"
        return "basic"
    if pos == "adj":
        if bare.endswith("bar") and len(bare) > 5:
            return "adj_bar"
        if bare.endswith("los") and len(bare) > 5:
            return "adj_los"
        if bare.endswith(("voll", "reich")) and len(bare) > 6:
            return "adj_voll"
        if bare.startswith("un") and len(bare) > 4:
            return "adj_un"
        if bare.endswith(("lich", "ig", "isch", "haft", "sam", "artig")) and len(bare) > 5:
            return "adj_suffix"
        return "basic"
    if pos == "n":
        if bare.endswith(("zeug", "mittel", "gerät", "maschine", "anlage", "stoff")) and len(bare) > 6:
            return "tool"
        if bare.endswith(("chen", "lein")) and len(bare) > 6:
            return "diminutive"
        if bare.endswith(("ung", "heit", "keit", "igkeit", "schaft", "tion", "ation",
                          "ismus", "ität", "nis", "tum", "sal", "ik")) and len(bare) > 6:
            return "abstract"
        if bare.endswith(("ist", "ent", "ant", "ling", "eur", "iker", "ologe")) and len(bare) > 5:
            return "person"
        if bare.endswith(("er", "or")) and len(bare) > 4 and any(m in gloss for m in PERSON_MARK):
            return "person"
        return "basic"
    return "basic"

stat = collections.Counter()
for r in LEX:
    while len(r) < 11:
        r.append("")
    r[10] = classify(r)
    stat[r[10]] += 1

json.dump(LEX, io.open(D + "LEX.json", "w", encoding="utf-8"), ensure_ascii=False)
json.dump(META, io.open(D + "MEANINGS.json", "w", encoding="utf-8"), ensure_ascii=False)

print("含义类别覆盖：")
for c in ORDER:
    print("  %-12s %-16s %5d" % (c, META[c]["zh"], stat[c]))
print("合计", sum(stat.values()))

# 抽检
import random
random.seed(4)
print("\n=== 抽检 ===")
for c in ["abstract", "person", "verb_sep", "verb_insep", "adj_bar", "adj_los", "adj_un", "tool", "diminutive"]:
    rows = [r for r in LEX if r[10] == c]
    print("\n[%s %s] n=%d" % (c, META[c]["zh"], len(rows)))
    for r in random.sample(rows, min(6, len(rows))):
        print("   %-24s %s" % (r[0], (r[2] or "")[:38]))

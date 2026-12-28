# -*- coding: utf-8 -*-
"""把抽取的 JSON 组装成前端数据块 data.js。"""
import json, io, os, collections, datetime

ROOT = r"C:\Users\Administrator\Documents\deepseek-harness\default-workspace"
D = os.path.join(ROOT, "_cards", "data") + "\\"
OUT = os.path.join(ROOT, "_cards", "src")
os.makedirs(OUT, exist_ok=True)

load = lambda n: json.load(io.open(D + n + ".json", encoding="utf-8"))
UNITS, LEX, GRAM, GX, HB, THEMES = load("UNITS"), load("LEX"), load("GRAM"), load("GRAM_EXTRA"), load("HANDBOOK"), load("THEMES")
SCENES = json.load(io.open(os.path.join(D, "SCENES.json"), encoding="utf-8"))
CONJ = json.load(io.open(os.path.join(D, "CONJ.json"), encoding="utf-8"))
EXTRA = json.load(io.open(os.path.join(ROOT, "_cards", "extra_grammar.json"), encoding="utf-8"))

# ---------- 1. 语法专题（手册 43 + 补写 8）----------
topics, title2id = [], {}
for lvl in ("A1", "A2", "B1", "B2"):
    for t in HB[lvl]:
        topics.append({"id": "h%d" % len(topics), "lvl": lvl, "t": t["t"], "body": t["body"]})
        title2id[t["t"]] = topics[-1]["id"]
for t in EXTRA["topics"]:
    topics.append({"id": "x%d" % len(topics), "lvl": t["lvl"], "t": t["t"], "body": t["body"]})
    title2id[t["t"]] = topics[-1]["id"]

# ---------- 2. 题目 ----------
qs = []

TITLE_ALIAS = {
    "过去时": "过去时（Präteritum）",
    "名词化": "第二格与名词化",
    "第二格": "第二格与名词化",
    "图表描述": "德福图表描述语法",
    "论证结构": "功能动词结构与学术句型",
    "学术句型": "功能动词结构与学术句型",
    "逻辑连接": "逻辑连接词体系",
    "定冠词": "冠词系统：定冠词、不定冠词与零冠词",
    "第四格": "一格与四格：冠词变格",
    "物主冠词": "物主冠词与命令式",
    "时间状语": "框型结构：德语语序的核心",
    "名词性别与复数": "名词的性别与复数",
    "一般疑问句": "疑问句与疑问词",
}


def resolve(title):
    if title in title2id:
        return title2id[title]
    if title in TITLE_ALIAS:
        return title2id.get(TITLE_ALIAS[title])
    return None


def add_q(lvl, topic_title, kind, s, ans=None, opts=None, ok=None, fix=None, why=""):
    tid = resolve(topic_title)
    assert tid, "未找到专题：" + str(topic_title)
    qs.append({"id": "q%d" % len(qs), "lvl": lvl, "topic": tid, "kind": kind, "s": s,
               "ans": ans, "opts": opts, "ok": ok, "fix": fix, "why": why})

# 2.1 填空题库 GRAM（主题名 → 专题标题）
GT = {
    "现在完成时": "现在完成时（Perfekt）", "动词现在时": "动词现在时变位（Präsens）",
    "强变化动词": "动词现在时变位（Präsens）", "被动语态": "被动语态（Passiv）",
    "否定词 kein": "否定：nicht 与 kein", "方位介词": "方位介词（Wechselpräpositionen）",
    "虚拟式 II": "虚拟式 II（Konjunktiv II）", "关系从句": "关系从句（Relativsatz）",
    "动词 + 介词": "动词与介词固定搭配", "功能动词": "功能动词结构与学术句型",
    "sein 现在时": "动词现在时变位（Präsens）", "haben 现在时": "动词现在时变位（Präsens）",
    "不定冠词": "冠词系统：定冠词、不定冠词与零冠词", "介词 in + 三格": "第三格（Dativ）与三格介词",
    "时间介词": "介词：时间与地点", "命令式": "物主冠词与命令式", "可分动词": "可分动词与句子语序",
    "过去分词": "现在完成时（Perfekt）", "第三格": "第三格（Dativ）与三格介词",
    "介词": "介词：时间与地点", "比较级": "形容词比较级与最高级", "最高级": "形容词比较级与最高级",
    "反身动词": "反身动词与反身代词", "从句 wenn": "从句：weil / dass / wenn / als",
    "从句 dass": "从句：weil / dass / wenn / als", "从句 weil": "从句：weil / dass / wenn / als",
    "将来时": "将来时与 zu + 不定式", "um … zu": "不定式结构：um…zu / ohne…zu / statt…zu",
    "ohne … zu": "不定式结构：um…zu / ohne…zu / statt…zu", "间接疑问": "从句：weil / dass / wenn / als",
    "让步从句": "让步从句", "因果连接": "逻辑连接词体系", "分词作定语": "分词定语（Partizipialattribute）",
    "lassen + 不定式": "被动的替代形式", "虚拟式过去时": "虚拟式过去时与非现实条件句",
    "间接引语": "间接引语与虚拟式 I", "被动替代": "被动的替代形式", "je … desto": "逻辑连接词体系",
    "介词 trotz": "让步从句", "介词 wegen": "第二格与名词化", "连接词": "逻辑连接词体系",
    "原因从句": "从句：weil / dass / wenn / als", "分词定语": "分词定语（Partizipialattribute）",
    "虚拟式/从句": "虚拟式 II（Konjunktiv II）", "形容词词尾": "形容词词尾变化（三套系统）",
}
for g in GRAM:
    add_q(g["lvl"], GT[g["t"]], "cloze", g["s"], ans=g["a"], why=g["why"])

# 2.2 GRAM_EXTRA 的 45 道题：逐条指定专题（顺序与源文件一致）
GX_TOPICS = [
    "动词现在时变位（Präsens）", "冠词系统：定冠词、不定冠词与零冠词", "动词现在时变位（Präsens）",
    "介词：时间与地点", "动词现在时变位（Präsens）", "否定：nicht 与 kein",
    "方位介词（Wechselpräpositionen）", "物主冠词与命令式", "过去时（Präteritum）",
    "反身动词与反身代词", "关系从句（Relativsatz）", "从句：weil / dass / wenn / als",
    "关系从句（Relativsatz）", "一格与四格：冠词变格", "第三格（Dativ）与三格介词",
    "被动语态（Passiv）", "虚拟式 II（Konjunktiv II）", "关系从句进阶：was、wo、wer 与介词",
    "不定式结构：um…zu / ohne…zu / statt…zu", "让步从句", "虚拟式 II（Konjunktiv II）",
    "被动语态：全时态与情态动词", "形容词词尾变化（三套系统）", "虚拟式过去时与非现实条件句",
    "间接引语与虚拟式 I", "从句：weil / dass / wenn / als", "现在完成时（Perfekt）",
    "逻辑连接词体系", "第二格与名词化", "功能动词结构与学术句型", "被动的替代形式",
    "动词现在时变位（Präsens）", "动词现在时变位（Präsens）", "动词现在时变位（Präsens）",
    "冠词系统：定冠词、不定冠词与零冠词", "框型结构：德语语序的核心", "反身动词与反身代词",
    "从句：weil / dass / wenn / als", "被动语态（Passiv）", "关系从句（Relativsatz）",
    "让步从句", "虚拟式 II（Konjunktiv II）", "被动语态：全时态与情态动词",
    "逻辑连接词体系", "被动的替代形式",
]
assert len(GX_TOPICS) == len(GX), (len(GX_TOPICS), len(GX))
for g, title in zip(GX, GX_TOPICS):
    if g["t"] == "choice":
        add_q(g["lvl"], title, "choice", g["q"], opts=g["opts"], ans=[g["opts"][g["a"]]], why=g["why"])
    else:
        add_q(g["lvl"], title, "judge", g["s"], ok=g["ok"], fix=g.get("fix"), why=g["why"])

# 2.3 补写题库
for q in EXTRA["questions"]:
    if q["kind"] == "choice":
        add_q(q["lvl"], q["t"], "choice", q["s"], opts=q["opts"], ans=[q["opts"][q["a"]]], why=q["why"])
    elif q["kind"] == "judge":
        add_q(q["lvl"], q["t"], "judge", q["s"], ok=q["ok"], fix=q.get("fix"), why=q["why"])
    else:
        add_q(q["lvl"], q["t"], "cloze", q["s"], ans=q["a"], why=q["why"])

# ---------- 3. 单元 → 语法专题 ----------
ALIAS = {
    "动词现在时": ["动词现在时变位（Präsens）"], "动词变位": ["动词现在时变位（Präsens）"],
    "强变化动词": ["动词现在时变位（Präsens）"], "名词性别与复数": ["名词的性别与复数"],
    "定冠词": ["冠词系统：定冠词、不定冠词与零冠词"], "不定冠词": ["冠词系统：定冠词、不定冠词与零冠词"],
    "否定冠词": ["否定系统：nicht、kein 与否定词"], "第四格": ["一格与四格：冠词变格"],
    "否定词 kein": ["否定：nicht 与 kein"], "情态动词": ["情态动词"], "情态动词主观用法": ["情态动词的主观用法"],
    "可分动词": ["可分动词与句子语序"], "介词": ["介词：时间与地点"], "时间介词": ["介词：时间与地点"],
    "地点介词": ["介词：时间与地点"], "方向介词": ["方位介词（Wechselpräpositionen）"],
    "方位介词": ["方位介词（Wechselpräpositionen）"], "物主冠词": ["物主冠词与命令式"],
    "物主冠词变格": ["物主冠词与命令式"], "命令式": ["物主冠词与命令式"],
    "W-疑问句": ["疑问句与疑问词"], "特殊疑问句": ["疑问句与疑问词"], "一般疑问句": ["疑问句与疑问词"],
    "现在完成时": ["现在完成时（Perfekt）"], "过去时": ["过去时（Präteritum）"],
    "第三格": ["第三格（Dativ）与三格介词"], "比较级": ["形容词比较级与最高级"],
    "比较级入门": ["形容词比较级与最高级"], "最高级": ["形容词比较级与最高级"],
    "反身动词": ["反身动词与反身代词"], "从句": ["从句：weil / dass / wenn / als"],
    "宾语从句": ["从句：weil / dass / wenn / als"], "时间从句": ["从句：weil / dass / wenn / als"],
    "原因从句": ["从句：weil / dass / wenn / als"], "将来时": ["将来时与 zu + 不定式"],
    "um … zu": ["不定式结构：um…zu / ohne…zu / statt…zu"], "ohne … zu": ["不定式结构：um…zu / ohne…zu / statt…zu"],
    "时间状语": ["框型结构：德语语序的核心"], "形容词词尾": ["形容词词尾变化（三套系统）"],
    "形容词词尾入门": ["形容词词尾变化（三套系统）"], "形容词": ["形容词词尾变化（三套系统）"],
    "被动语态": ["被动语态（Passiv）", "被动语态：全时态与情态动词"], "被动语态入门": ["被动语态（Passiv）"],
    "被动替代": ["被动的替代形式"], "被动替代形式": ["被动的替代形式"],
    "虚拟式": ["虚拟式 II（Konjunktiv II）", "虚拟式 II：非现实、礼貌、建议、愿望", "虚拟式过去时与非现实条件句", "间接引语与虚拟式 I"],
    "虚拟式 II": ["虚拟式 II（Konjunktiv II）", "虚拟式 II：非现实、礼貌、建议、愿望"],
    "关系从句": ["关系从句（Relativsatz）", "关系从句进阶：was、wo、wer 与介词"], "关系从句入门": ["关系从句（Relativsatz）"],
    "介词搭配": ["动词与介词固定搭配", "介词搭配系统：动词、名词、形容词"],
    "第二格": ["第二格与名词化"], "名词化": ["第二格与名词化", "名词化与动名词转换"],
    "分词定语": ["分词定语（Partizipialattribute）"], "逻辑连接": ["逻辑连接词体系"],
    "因果连接": ["逻辑连接词体系"], "图表描述": ["德福图表描述语法"],
    "论证结构": ["功能动词结构与学术句型"], "学术句型": ["功能动词结构与学术句型"],
    "国家与语言": ["国家与语言"], "es gibt + 四格": ["es gibt + 四格"], "数字与钟点": ["数字与钟点"],
    "形容词作表语": ["形容词作表语"], "天气表达": ["天气表达"], "频率副词": ["频率副词"],
    "感官动词": ["感官动词"], "让步": ["让步从句"], "让步从句": ["让步从句"],
    "sein / haben": ["动词现在时变位（Präsens）"],
}

unmapped = collections.Counter()
word_unit_index = collections.defaultdict(list)
for i, r in enumerate(LEX):
    word_unit_index[r[5]].append(i)

# 扩展词按释义/词根关键词归入课程主题（theme_assign.py 生成）
try:
    THEME_MAP = json.load(io.open(D + "THEME_MAP.json", encoding="utf-8"))
except Exception:
    THEME_MAP = {}
applied = 0
for r in LEX:
    if not str(r[5]).startswith("X-"):
        continue
    wid = str(r[5]) + "|" + r[0]
    t = THEME_MAP.get(wid)
    if t and t in THEMES and r[6] == "general":
        r[6] = t
        applied += 1
print("  主题归类：扩展词 %d 个" % applied)

# 综合词汇：无法可靠归入 25 个课程主题的扩展词
THEMES["general"] = {"zh": "综合词汇", "emoji": "📎", "color": "#7c8698"}
# 主题统计
theme_stat = collections.defaultdict(lambda: collections.Counter())
for r in LEX:
    u = r[5]
    lvl = u[2:] if u.startswith("X-") else u.split("-")[0]
    theme_stat[r[6]][lvl] += 1
    theme_stat[r[6]]["_auto" if u.startswith("X-") else "_core"] += 1

# 词义类型（构词义）统计
MEANINGS = load("MEANINGS")
meaning_stat = collections.defaultdict(lambda: collections.Counter())
for r in LEX:
    u = r[5]
    lvl = u[2:] if u.startswith("X-") else u.split("-")[0]
    code = r[10] if len(r) > 10 and r[10] else "basic"
    meaning_stat[code][lvl] += 1
    meaning_stat[code]["_core" if not u.startswith("X-") else "_auto"] += 1
missing_mean = [r[0] for r in LEX if not (len(r) > 10 and r[10])]
if missing_mean:
    print("⚠ 缺少含义类别:", len(missing_mean), missing_mean[:5])

units_out = []
for u in UNITS:
    tids = []
    for g in u["gram"]:
        titles = ALIAS.get(g, [])
        if not titles and g in title2id:
            titles = [g]   # 单元里直接写专题全名时也认
        if not titles:
            unmapped[g] += 1
        for t in titles:
            tid = title2id.get(t)
            if tid and tid not in tids:
                tids.append(tid)
    units_out.append({"id": u["id"], "lvl": u["lvl"], "n": u["n"], "de": u["de"], "zh": u["zh"],
                      "theme": u["theme"], "gram": tids, "gn": u["gram"], "phr": u["phrases"],
                      "w": word_unit_index.get(u["id"], [])})

# ---------- 4. 专题 ↔ 单元 / 题目 ----------
for t in topics:
    t["units"] = [u["id"] for u in units_out if t["id"] in u["gram"]]
    t["qs"] = []
for q in qs:
    next(t for t in topics if t["id"] == q["topic"])["qs"].append(q["id"])

data = {
    "meta": {"built": datetime.date.today().isoformat(), "words": len(LEX), "units": len(units_out),
             "topics": len(topics), "questions": len(qs)},
    "themes": THEMES, "units": units_out, "words": LEX,
    "themeStat": {k: dict(v) for k, v in theme_stat.items()},
    "meanings": MEANINGS,
    "meaningStat": {k: dict(v) for k, v in meaning_stat.items()},
    "meaningOrder": ["basic", "abstract", "person", "tool", "diminutive", "verb_sep", "verb_insep",
                     "adj_bar", "adj_los", "adj_voll", "adj_un", "adj_suffix", "function", "phrase"],
    "topics": [{"id": t["id"], "lvl": t["lvl"], "t": t["t"], "body": t["body"], "units": t["units"],
                "qs": t["qs"]} for t in topics],
    "qs": [{"id": q["id"], "lvl": q["lvl"], "topic": q["topic"], "kind": q["kind"], "s": q["s"],
            "ans": q["ans"], "opts": q["opts"], "ok": q["ok"], "fix": q["fix"], "why": q["why"]} for q in qs],
    "senses": (json.load(io.open(os.path.join(ROOT, "_cards", "data", "SENSES.json"), encoding="utf-8"))
               if os.path.exists(os.path.join(ROOT, "_cards", "data", "SENSES.json")) else {}),
    "lesen": (json.load(io.open(os.path.join(ROOT, "_cards", "data", "LESEN_TDF.json"), encoding="utf-8"))
              if os.path.exists(os.path.join(ROOT, "_cards", "data", "LESEN_TDF.json")) else []),
    "scenes": SCENES,
    "conj": CONJ,
    "videos": (json.load(io.open(os.path.join(ROOT, "_cards", "data", "VIDEOS.json"), encoding="utf-8"))
               if os.path.exists(os.path.join(ROOT, "_cards", "data", "VIDEOS.json")) else []),
    "library": (json.load(io.open(os.path.join(ROOT, "_cards", "data", "LIBRARY.json"), encoding="utf-8"))
                if os.path.exists(os.path.join(ROOT, "_cards", "data", "LIBRARY.json")) else {"books": [], "handouts": []}),
    "dino": (json.load(io.open(os.path.join(ROOT, "_cards", "data", "DINO.json"), encoding="utf-8"))
             if os.path.exists(os.path.join(ROOT, "_cards", "data", "DINO.json")) else {"books": []}),
}

js = "window.DATA = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n"
io.open(os.path.join(OUT, "data.js"), "w", encoding="utf-8").write(js)
print("data.js", round(len(js) / 1024), "KB")
print("units", len(units_out), "topics", len(topics), "questions", len(qs))
print("有题专题", sum(1 for t in topics if t["qs"]), "/", len(topics))
print("无题专题:", [t["t"] for t in topics if not t["qs"]])
print("未被任何单元引用的专题:", [t["t"] for t in topics if not t["units"]])
print("未映射单元语法点:", dict(unmapped))
print("单元词数合计", sum(len(u["w"]) for u in units_out))

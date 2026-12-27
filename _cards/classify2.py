# -*- coding: utf-8 -*-
"""v2：关键词 + 种子词相似度（中文二元组 + 德语复合词词头）联合打分。
   种子 = 412 个有真实单元主题的精讲词。
"""
import json, io, os, re, collections, random, math

ROOT = r"C:\Users\Administrator\Documents\deepseek-harness\default-workspace"
D = os.path.join(ROOT, "_cards", "data") + "\\"
LEX = json.load(io.open(D + "LEX.json", encoding="utf-8"))
THEMES = json.load(io.open(D + "THEMES.json", encoding="utf-8"))

HAN = re.compile(r"[\u4e00-\u9fff]")
CJK = re.compile(r"[^\u4e00-\u9fff]+")

def bigrams(s):
    s = CJK.sub("", s or "")
    return set(s[i:i + 2] for i in range(len(s) - 1))

def head(term):
    """德语名词的复合词词头（去掉冠词后取最后 4-7 个字符做粗略匹配）"""
    t = re.sub(r"^(der|die|das)\s+", "", (term or "").lower())
    t = re.sub(r"[^a-zäöüß]", "", t)
    return t

# ---------- 种子 ----------
seeds = []   # (theme, bigram set, german head string)
for r in LEX:
    if r[5].startswith("X-"):
        continue
    bg = bigrams(r[2])
    if len(bg) >= 1:
        seeds.append((r[6], bg, head(r[0])))

theme_seeds = collections.defaultdict(list)
for th, bg, h in seeds:
    theme_seeds[th].append((bg, h))

# 复合词词头词典（德语常见词尾 → 主题），提高德语侧召回
HEAD_MAP = {
    "haus": "home", "wohnung": "home", "zimmer": "home", "möbel": "home", "tür": "home",
    "fenster": "home", "garten": "home", "küche": "home", "bad": "home", "bett": "home",
    "arzt": "health", "krankheit": "health", "kranken": "health", "medizin": "health",
    "therapie": "health", "pflege": "health", "schmerz": "health", "klinik": "health",
    "schule": "study", "prüfung": "study", "student": "study", "lehrer": "study",
    "studium": "study", "bildung": "study", "universität": "study", "unterricht": "study",
    "arbeit": "work", "beruf": "work", "firma": "work", "chef": "work", "büro": "work",
    "gehalt": "work", "stelle": "work", "vertrag": "work", "kollege": "work",
    "zeit": "time", "jahr": "time", "tag": "time", "woche": "time", "monat": "time",
    "stunde": "time", "minute": "time", "uhr": "time", "datum": "time",
    "geld": "money", "preis": "money", "kosten": "money", "bank": "money", "markt": "money",
    "steuer": "money", "rechnung": "money", "wirtschaft": "money", "kredit": "money",
    "straße": "city", "platz": "city", "bahn": "city", "verkehr": "city", "brücke": "city",
    "stadt": "city", "park": "city", "gebäude": "city",
    "reise": "travel", "flug": "travel", "zug": "travel", "hotel": "travel", "urlaub": "travel",
    "fahrkarte": "travel", "flughafen": "travel", "gepäck": "travel", "tourismus": "travel",
    "essen": "food", "brot": "food", "fleisch": "food", "speise": "food", "gericht": "food",
    "restaurant": "food", "kuchen": "food", "suppe": "food", "käse": "food",
    "wein": "drink", "bier": "drink", "kaffee": "drink", "wasser": "drink", "saft": "drink",
    "kleid": "clothes", "hose": "clothes", "schuh": "clothes", "mantel": "clothes",
    "hemd": "clothes", "mode": "clothes", "stoff": "clothes",
    "wetter": "weather", "regen": "weather", "schnee": "weather", "sturm": "weather",
    "wind": "weather", "sonne": "weather", "wolke": "weather", "temperatur": "weather",
    "baum": "nature", "wald": "nature", "tier": "nature", "pflanze": "nature",
    "umwelt": "nature", "klima": "nature", "fluss": "nature", "berg": "nature", "meer": "nature",
    "energie": "nature", "müll": "nature", "luft": "nature",
    "medien": "media", "zeitung": "media", "nachricht": "media", "fernsehen": "media",
    "werbung": "media", "presse": "media", "sendung": "media", "radio": "media",
    "kunst": "culture", "musik": "culture", "film": "culture", "theater": "culture",
    "museum": "culture", "literatur": "culture", "buch": "culture", "geschichte": "culture",
    "kultur": "culture", "religion": "culture", "kirche": "culture",
    "gesellschaft": "society", "politik": "society", "staat": "society", "gesetz": "society",
    "recht": "society", "wahl": "society", "bürger": "society", "regierung": "society",
    "partei": "society", "migration": "society", "bevölkerung": "society",
    "technik": "tech", "technologie": "tech", "maschine": "tech", "computer": "tech",
    "software": "tech", "daten": "tech", "netz": "tech", "system": "tech", "gerät": "tech",
    "erfind": "tech", "digital": "tech", "robot": "tech",
    "sprache": "language", "wort": "language", "satz": "language", "grammatik": "language",
    "sprach": "language", "schrift": "language", "übersetz": "language",
    "ethik": "ethics", "moral": "ethics", "verantwort": "ethics", "gewissen": "ethics",
    "würde": "ethics", "gerecht": "ethics", "freiheit": "ethics", "schuld": "ethics",
    "familie": "family", "kind": "family", "eltern": "family", "mutter": "family",
    "vater": "family", "ehe": "family", "bruder": "family", "schwester": "family",
    "freund": "people", "mensch": "people", "person": "people", "leute": "people",
    "gast": "people", "nachbar": "people", "kollege": "people",
    "körper": "body", "kopf": "body", "hand": "body", "herz": "body", "zahn": "body",
    "auge": "body", "bein": "body", "haut": "body", "blut": "body", "magen": "body",
    "sport": "leisure", "spiel": "leisure", "freizeit": "leisure", "hobby": "leisure",
    "feier": "leisure", "fest": "leisure", "verein": "leisure", "urlaub2": "leisure",
    "grüß": "greet", "willkommen": "greet", "dank": "greet",
}

def keyword_theme(term, meaning, ex_zh):
    """直接命中强关键词（少量高精度规则）"""
    t = (term or "").lower()
    m = meaning or ""
    best, bs = None, 0
    for h, th in HEAD_MAP.items():
        if h.endswith("2"):
            continue
        if h in t and len(h) >= 4:
            sc = len(h)
            if sc > bs:
                best, bs = th, sc
    return best, bs

def sim_theme(term, meaning):
    bg = bigrams(meaning)
    h = head(term)
    best, bs, bth = 0.0, 0.0, None
    for th, lst in theme_seeds.items():
        for sbg, sh in lst:
            s = 0.0
            if bg and sbg:
                inter = len(bg & sbg)
                if inter:
                    s += inter / math.sqrt(len(bg) * len(sbg))
            if sh and h and len(sh) >= 4 and (sh in h or h in sh):
                s += 0.55
            if s > bs:
                bs, bth = s, th
    return bth, bs

stat = collections.Counter()
rows = []
for i, r in enumerate(LEX):
    if not r[5].startswith("X-"):
        stat["精讲词"] += 1
        continue
    th1, s1 = keyword_theme(r[0], r[2], r[4])
    th2, s2 = sim_theme(r[0], r[2])
    cand = {}
    if th1:
        cand[th1] = cand.get(th1, 0) + 1.6
    if th2:
        cand[th2] = cand.get(th2, 0) + s2
    if not cand:
        r[6] = "general"; stat["general"] += 1; rows.append((i, "general", 0)); continue
    th, sc = max(cand.items(), key=lambda kv: kv[1])
    if sc < 0.30:
        r[6] = "general"; stat["general"] += 1; rows.append((i, "general", sc)); continue
    r[6] = th
    stat[th] += 1
    rows.append((i, th, sc))

json.dump(LEX, io.open(D + "LEX.json", "w", encoding="utf-8"), ensure_ascii=False)
ext = sum(v for k, v in stat.items() if k != "精讲词")
print("扩展词", ext, "已归类", ext - stat["general"], "综合", stat["general"],
      "覆盖率 %.1f%%" % ((ext - stat["general"]) / ext * 100))
print()
for k, v in stat.most_common():
    print("  %-10s %-12s %5d" % (k, THEMES.get(k, {}).get("zh", "综合"), v))

random.seed(11)
print("\n=== 抽样 8 个/主题 ===")
for th in [t for t in THEMES if t != "vocab"] + ["general"]:
    idx = [i for i in range(len(LEX)) if LEX[i][6] == th and LEX[i][5].startswith("X-")]
    if not idx:
        continue
    print("\n[%s %s] n=%d" % (th, THEMES.get(th, {}).get("zh", "综合"), len(idx)))
    for i in random.sample(idx, min(8, len(idx))):
        r = LEX[i]
        print("   %-22s %s" % (r[0], (r[2] or "")[:40]))

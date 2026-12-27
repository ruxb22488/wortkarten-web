# -*- coding: utf-8 -*-
"""把 ASR 转写 + 视频清单 → _cards/data/VIDEOS.json
用法: python _cards/_mk_videos.py
要点来源：优先 _cards/_asr/_summ/<idx>.json（LLM 摘要），否则用启发式抽取。
"""
import os, json, re, glob

ROOT = r"C:\Users\Administrator\Documents\deepseek-harness\default-workspace"
INV = os.path.join(ROOT, r"_cards\_video_inventory.json")
ASR = os.path.join(ROOT, r"_cards\_asr")
SUMM = os.path.join(ASR, "_summ")
UNITS = json.load(open(os.path.join(ROOT, r"_cards\data\UNITS.json"), encoding="utf-8"))
OUT = os.path.join(ROOT, r"_cards\data\VIDEOS.json")

rows = json.load(open(INV, encoding="utf-8"))

import difflib

def norm(s):
    return re.sub(r"[\s]+", "", (s or "").lower().replace("&", ""))

unit_by_key = {}
for u in UNITS:
    unit_by_key[norm(u["de"])] = u

def fuzzy_unit(de):
    k = norm(de)
    if not k: return None
    best, bestr = None, 0.0
    for u in UNITS:
        r = difflib.SequenceMatcher(None, k, norm(u["de"])).ratio()
        if r > bestr: best, bestr = u, r
    return best if bestr >= 0.85 else None

def parse(path):
    rel = path[3:] if path.lower().startswith("e:\\") else path      # 去掉 E:\
    parts = rel.split("\\")
    if parts and parts[0] == "德语": parts = parts[1:]
    course = parts[0] if parts else ""
    m = re.search(r"德语\s*(A1|A2|B1|B2\.1|B2\.2)\s*基础课", course)
    lvl = m.group(1) if m else ""
    lesson = parts[1] if len(parts) > 1 else ""
    section = parts[2] if len(parts) > 3 else ""
    title = os.path.splitext(parts[-1])[0]
    # 去掉 "01." 前缀
    strip = lambda s: re.sub(r"^\d+[\.、]\s*", "", s).strip()
    return {"lvl": lvl, "course": re.sub(r"^\d+\.", "", course), "lessonRaw": strip(lesson),
            "section": strip(section), "title": strip(title), "rel": rel}

def unit_for(v):
    lv = v["lvl"]; lr = v["lessonRaw"]
    # 1) A1/A2：用德语标题匹配（"第一课&TreffenimCafé"）
    if "&" in lr:
        de = lr.split("&", 1)[1]
        u = unit_by_key.get(norm(de)) or fuzzy_unit(de)
        if u: return u
    # 2) B1/B2：用单元序号匹配（"第一单元" / "Einheit1：第一单元" / "Eihheit2第二单元"）
    m = re.search(r"第([一二三四五六七八九十]+)单元", lr)
    if m:
        n = "一二三四五六七八九十".index(m.group(1)) + 1 if len(m.group(1)) == 1 else {"十一": 11, "十二": 12, "十三": 13, "十四": 14, "十五": 15, "十六": 16}.get(m.group(1), 0)
        for u in UNITS:
            if u["lvl"] == lv.split(".")[0] and u["n"] == n: return u
    m = re.search(r"Einheit\s*(\d+)", lr, re.I)
    if m:
        n = int(m.group(1))
        for u in UNITS:
            if u["lvl"] == lv.split(".")[0] and u["n"] == n: return u
    return None

# ---------- 启发式要点 ----------
KW = [
    (3, ["意思是", "表示", "指的是", "叫做", "相当于", "翻译成", "意思是说", "也就是说"]),
    (3, ["注意", "记住", "重点是", "关键是", "区别", "不同点", "特殊"]),
    (2, ["规则", "变位", "用法", "句型", "搭配", "固定", "结构", "时态", "语态", "复数", "词性", "介词", "冠词",
         "形容词", "动词", "名词", "从句", "虚拟", "被动", "比较级", "最高级", "命令式", "完成时", "第二格", "第三格", "第四格"]),
    (2, ["比如", "例如", "比如说", "举个例子"]),
    (1, ["因为", "所以", "但是", "如果", "那么", "首先", "然后", "最后"]),
]
FILLER = ["对吧", "没错", "是不是", "好吧", "那么呢", "嗯"]

def split_sentences(segs):
    out = []
    for s in segs:
        t = s[2]
        for piece in re.split(r"(?<=[。！？!?])", t):
            piece = piece.strip()
            if len(piece) >= 8:
                out.append((s[0], piece))
    return out

def score_sentence(t):
    sc = 0
    for w, kws in KW:
        for kw in kws:
            if kw in t: sc += w; break
    if re.search(r"[A-Za-zÄÖÜäöüß]{3,}", t): sc += 1
    if len(t) > 70: sc -= 1
    if t.count("的") >= 6: sc -= 1
    return sc

def heuristic_bullets(segs):
    sents = split_sentences(segs)
    if not sents: return []
    scored = [(score_sentence(t), t, ts) for ts, t in sents]
    scored.sort(key=lambda x: -x[0])
    picked = []
    for sc, t, ts in scored:
        if sc <= 0: break
        key = re.sub(r"\W", "", t)[:10]
        if any(re.sub(r"\W", "", p[1])[:10] == key for p in picked): continue
        picked.append((ts, t, sc))
        if len(picked) >= 5: break
    if not picked:
        picked = [(sents[0][0], sents[0][1], 0), (sents[len(sents) // 2][0], sents[len(sents) // 2][1], 0)]
    picked.sort(key=lambda x: x[0])
    return [p[1][:90] for p in picked]

def german_words(segs):
    cnt = {}
    for s in segs:
        for m in re.findall(r"[A-Za-zÄÖÜäöüß][A-Za-zÄÖÜäöüß'’\-]{2,}", s[2]):
            cnt[m] = cnt.get(m, 0) + 1
    stop = set("the and for you are not with this that have from they will was".split())
    items = [(k, v) for k, v in cnt.items() if k.lower() not in stop and len(k) >= 4]
    items.sort(key=lambda x: (-x[1], x[0]))
    return [k for k, v in items[:10] if v >= 1]

CJK = r"\u4e00-\u9fff，。、；：？！“”‘’（）《》…—"

def tidy(t):
    t = re.sub(r"(?<=[%s])\s+(?=[%s])" % (CJK, CJK), "", t or "")
    t = re.sub(r"(?<=[\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])", "", t)
    return t.strip()

# ---------- LLM 摘要（_cards/_asr/_summ_bNN.json，可多批合并） ----------
SUMMAP = {}
for sp in glob.glob(os.path.join(ASR, "_summ_*.json")) + glob.glob(os.path.join(ASR, "_summ", "*.json")):
    try:
        sd = json.load(open(sp, encoding="utf-8"))
    except Exception as e:
        print("summary parse fail", sp, e); continue
    items = sd.get("items") if isinstance(sd, dict) else sd
    for it in items or []:
        if "i" in it: SUMMAP[int(it["i"])] = it
print("summaries", len(SUMMAP))

# ---------- 主流程 ----------
out = []
missing = []
for i, r in enumerate(rows):
    v = parse(r["path"])
    u = unit_for(v)
    p = os.path.join(ASR, "%03d.json" % i)
    segs = []
    if os.path.exists(p):
        d = json.load(open(p, encoding="utf-8"))
        segs = [[s[0], s[1], tidy(s[2])] for s in (d.get("segs") or [])]
        segs = [s for s in segs if s[2]]
    else:
        missing.append(i)
    bullets = []
    kws = []
    sd = SUMMAP.get(i)
    if sd:
        bullets = [str(x).strip() for x in (sd.get("points") or []) if str(x).strip()][:6]
        kws = [str(x).strip() for x in (sd.get("terms") or []) if str(x).strip()][:12]
    if not bullets:
        bullets = heuristic_bullets(segs)
    if not kws:
        kws = []
    out.append({
        "i": i, "lv": v["lvl"], "cr": v["course"], "ls": v["lessonRaw"], "sc": v["section"],
        "ti": v["title"], "du": round((r.get("dur") or 0) / 60, 1), "un": u["id"] if u else "",
        "ut": u["de"] if u else "", "uz": u["zh"] if u else "",
        "kp": bullets, "gw": kws, "sg": segs, "rel": v["rel"],
    })

json.dump(out, open(OUT, "w", encoding="utf-8"), ensure_ascii=False)
print("videos", len(out), "missing transcripts", len(missing), "chars", sum(len(x[2]) for v in out for x in v["sg"]))
print("units mapped", sum(1 for v in out if v["un"]), "/", len(out))
print("no bullets", sum(1 for v in out if not v["kp"]))
for v in out[:3]:
    print(v["i"], v["lv"], v["ls"], "|", v["sc"], "|", v["ti"], "| unit", v["un"], "| kp", v["kp"][:2], "| gw", v["gw"][:5])

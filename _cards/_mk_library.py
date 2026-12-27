# -*- coding: utf-8 -*-
"""PDF 元数据 → _cards/data/LIBRARY.json"""
import os, json, re
from pypdf import PdfReader
import logging
logging.getLogger("pypdf").setLevel(logging.ERROR)

ROOT = r"C:\Users\Administrator\Documents\deepseek-harness\default-workspace"
vol = json.load(open(os.path.join(ROOT, r"_cards\_pdf_textvol.json"), encoding="utf-8"))

CAT_RULES = [
    ("考试", ["德福", "DSH", "专四", "Schriftlicher", "真题"]),
    ("词汇", ["词汇", "Wortschatz", "单词"]),
    ("语法", ["语法", "Grammatik"]),
    ("阅读写作", ["阅读", "写作", "Ausdruck"]),
    ("教材", ["交际德语", "学生用书", "新编大学德语"]),
    ("图解词典", ["Bildwörterbuch", "Picture Dictionary", "图典", "图解", "会话词典", "Wörterbuch"]),
    ("绘本漫画", ["Waldo", "WALDO", "Dino", "Unser Tag", "Tür auf", "Piep", "小屁孩", "Learn German", "German for", "Mein erstes", "First 200", "Fühlen", "德语漫画"]),
]
NOTES = {
    "德语词汇联想与速记": "按主题联想记忆的核心词汇书，适合配合词卡扩充词量。",
    "五千德语基本词汇速通": "高频词表，按字母排序，当速查词典用。",
    "德语核心词汇与1000短语精解": "核心词 + 短语搭配精讲，例句丰富。",
    "德福DSH核心词汇详解": "德福 / DSH 考试高频词详解。",
    "德福考前必备：语法": "徐立华德福语法专项。",
    "德福考前必备 听力": "徐立华德福听力专项。",
    "德福考前必备：词汇": "徐立华德福词汇专项。",
    "Schriftlicher_Ausdruck": "德福写作（书面表达）专项。",
    "德福考试高分突破真题集": "德福真题集，考前刷题用。",
    "专四": "德语专业四级真题（2013–2015）。",
    "德语语法吐血大总结": "20 页语法速查，考前翻一遍很值（本 App 里可看文字版）。",
    "新编大学德语（第2版） 阅读训练": "阅读专项训练。",
    "词汇练习": "配套词汇练习册（全 4 册）。",
    "交际德语教程": "交际德语教程学生用书，课文 + 练习。",
    "Waldo": "Waldo 系列德语小故事绘本，句子短、图大字少。",
    "Bildwörterbuch": "图画词典：看图记词。",
    "Picture Dictionary": "英语释义的德语图画词典。",
    "German for Everyone Junior": "DK 出品，每天 5 个词的图解词汇书。",
    "German for Beginners": "Usborne 德语入门绘本。",
    "Learn German": "图文并茂的德语入门读物。",
    "Learn German the Fast and Fun Way": "轻松德语速成，情景对话多。",
    "情景式德语图解字典": "情景式图解字典：按场景记词。",
    "即学即用德语会话词典": "会话词典，口语短句多。",
    "我的第一本德语单词书": "儿童图解单词书。",
    "我的第一本德语图典": "儿童图解词典。",
    "First 200 Words": "最初的 200 个德语词。",
    "Unser Tag": "我们的一天：日常作息小绘本。",
    "Sag mal Piep!": "小鸡 Piep 的小故事。",
    "Tür auf, Tür zu": "开门关门：方位与动作小绘本。",
    "wie man einen Dino besiegt": "怎么打败一只恐龙：趣味小故事。",
    "小屁孩日记": "小屁孩日记德语版。",
    "Mein erstes Bildwörterbuch": "我的第一本图画词典（德语）。",
    "Fühlen und Begreifen": "触摸认知类绘本。",
}

def clean_title(fn):
    t = os.path.splitext(fn)[0]
    by = ""
    for m in list(re.finditer(r"[（(]([^()（）]*)[)）]", t)):
        c = m.group(1)
        if re.search(r"\d", c): continue
        c2 = re.sub(r"z-lib\.org|编著|编|作者|译", "", c).strip(" ,、-")
        if c2.lower() in ("unknown", "-", ""): c2 = ""
        if not by and c2: by = c2
        t = t.replace(m.group(0), "")
    t = re.sub(r"\(z-lib\.org\)", "", t)
    t = re.sub(r"\(\d+\)", "", t)
    t = re.sub(r"^\d+[\.、]\s*", "", t)
    t = re.sub(r"[-_]\s*$", "", t).strip()
    return t.strip(), by

def cat_of(path, title):
    s = path + " " + title
    for c, kws in CAT_RULES:
        for k in kws:
            if k.lower() in s.lower(): return c
    return "其他"

books, handouts = [], []
_OKCH = re.compile(r"[A-Za-zÄÖÜäöüß0-9\s\.\,\;\:\!\?\-\(\)\[\]\{\}\"'/\\%&§°€+*_=<>|~#@®©™·•…–—’‘“”„«»°²³½¼¾]|[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]")

def looks_like_text(t):
    """提取出来的“文字”是不是真内容：挡掉乱码（CID 映射错）、整页水印 URL、扫描件文件名列表。"""
    if len(t) < 200:
        return False
    weird = sum(1 for ch in t if not _OKCH.match(ch)) / len(t)
    if weird > 0.05:
        return False
    if len(re.findall(r"https?://", t)) > 10:
        return False
    if len(re.findall(r"ScanImage", t)) > 20:
        return False
    return True

_seen = set()
# OCR 文本（_ocr/fixed/NN.json，key 是原文件名）
_ocr_by_fn = {}
_ocr_dir = os.path.join(ROOT, "_cards", "_ocr", "fixed")
if os.path.isdir(_ocr_dir):
    for f in sorted(os.listdir(_ocr_dir)):
        if f.endswith(".json"):
            try:
                d = json.load(open(os.path.join(_ocr_dir, f), encoding="utf-8"))
                _ocr_by_fn[d["f"]] = os.path.join(_ocr_dir, f)
            except Exception:
                pass
print("ocr books available:", len(_ocr_by_fn))

for x in vol:
    p = x["path"]; fn = os.path.basename(p)
    if "讲义" in p:
        continue  # 讲义已从资料库移除（源文件仍在 E:\德语）
    title, by = clean_title(fn)
    cat = cat_of(p, title)
    note = ""
    for k, v in NOTES.items():
        if k.lower() in fn.lower(): note = v; break
    txt = ""
    if x["chars"]:
        try:
            r = PdfReader(p)
            txt = "\n".join((pg.extract_text() or "") for pg in r.pages).strip()
        except Exception:
            txt = ""
    ocr = False
    if not looks_like_text(txt) and fn in _ocr_by_fn:
        d = json.load(open(_ocr_by_fn[fn], encoding="utf-8"))
        ot = "\n".join(d.get("text", [])).strip()
        if len(ot) >= 200:
            txt = ot
            ocr = True
    if len(txt) < 200:
        continue  # 连 OCR 都没有内容（真空白）才不入库
    h = __import__("hashlib").md5(txt.encode()).hexdigest()
    if h in _seen:
        continue  # 同一本书的两个副本只留一份
    _seen.add(h)
    books.append({"t": title, "by": by, "cat": cat, "p": x["pages"], "mb": round(x["size"] / 1e6, 1),
                  "f": fn, "note": note, "text": txt, "rel": p[3:], "ocr": ocr})

order = ["考试", "词汇", "语法", "阅读写作", "教材", "图解词典", "绘本漫画", "其他"]
books.sort(key=lambda b: (order.index(b["cat"]) if b["cat"] in order else 9, b["t"]))
handouts.sort(key=lambda h: (h["lvl"], h["t"]))

out = {"books": books, "handouts": handouts}
json.dump(out, open(os.path.join(ROOT, r"_cards\data\LIBRARY.json"), "w", encoding="utf-8"), ensure_ascii=False)
print("books", len(books), "handouts", len(handouts))
print("with text:", sum(1 for b in books if b["text"]), "books;", sum(1 for h in handouts if h["text"]), "handouts")
print("chars:", sum(len(b["text"]) for b in books) + sum(len(h["text"]) for h in handouts))
for b in books[:6]: print(" ", b["cat"], "|", b["t"], "|", b["by"], "|", b["p"], "页", b["mb"], "MB |", b["note"][:20])
for h in handouts[:4]: print(" ", h["t"], h["by"], h["p"], len(h["text"]))

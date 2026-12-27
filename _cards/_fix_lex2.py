# -*- coding: utf-8 -*-
"""LEX 复审第二步：
1) 清理 zh 里的词典元信息（pl./n. (-[e]s,-e)./[die] pl.XXX/（参见：…）/英文释义）
2) 删掉纯变形条目（复数形、动词变位形），前提是原形条目存在
"""
import json, os, re, shutil, collections

ROOT = os.path.dirname(os.path.abspath(__file__))
P = os.path.join(ROOT, "data", "LEX.json")
LEX = json.load(open(P, encoding="utf-8"))
if not os.path.exists(P + ".bak2"):
    shutil.copyfile(P, P + ".bak2")

CJK = re.compile(r"[\u4e00-\u9fff]")

def clean_zh(z):
    s = z
    s = re.sub(r"（参见：[^）]*）", "", s)
    s = re.sub(r"\(参见：[^)]*\)", "", s)
    s = re.sub(r"[（(][^（）()]*[A-Za-zÄÖÜäöüß]{2,}[^（）()]*[）)]", "", s)
    s = re.sub(r"^\s*(\[[a-zäöü]+\]\s*)?(pl\.\s*[A-Za-zÄÖÜäöüß][A-Za-zÄÖÜäöüß\-]*\s*)", "", s)
    s = re.sub(r"^\s*\[(der|die|das)\]\s*", "", s)
    s = re.sub(r"^\s*\[[a-zäöü]+\]\s*", "", s)
    s = re.sub(r"^\s*(n|m|f|v|vt|vi|adj|adv)\.\s*\([^)]*\)\.?\s*", "", s, flags=re.I)
    s = re.sub(r"^\s*-\s*(en|e|n|s)\s*", "", s)
    s = re.sub(r"^\s*(der|die|das)\s+-\s*/?\s*-?\w*\s*", "", s)
    s = re.sub(r"[\s,;。；]*(?=[A-Za-z]{3,}\b)[A-Za-zÄÖÜäöüß][A-Za-zÄÖÜäöüß ,\-/]*$", "", s)
    s = re.sub(r"^\s*[，,;；。.、\s]+", "", s)
    s = re.sub(r"\s*[，,;；。.\s]+$", "", s)
    return s.strip()

INF_RE = re.compile(r"(的复数|的过去分词|的现在时|的过去时|现在时直陈式|单数第[一二三]|复数第[一二三]|的变位|复数形式)")

orig = [r[2] for r in LEX]
changed = 0
for r in LEX:
    n = clean_zh(r[2])
    if n and n != r[2]:
        r[2] = n
        changed += 1
print("zh cleaned:", changed)

heads = {r[0] for r in LEX}

def base_of(de):
    if not de.startswith(("der ", "die ", "das ")):
        return None
    art, w = de.split(" ", 1)
    cands = []
    for suf in ("en", "e", "n", "s", "er"):
        if w.endswith(suf):
            cands.append(art + " " + w[: -len(suf)])
    cands += ["die " + w, "der " + w, "das " + w]
    for c in cands:
        if c != de and c in heads:
            return c
    return None

keep, dropped = [], []
for i, r in enumerate(LEX):
    de, zh0, zh = r[0], orig[i], r[2]
    is_plural = de.startswith(("der ", "die ", "das ")) and ("的复数" in zh0 or "pl." in zh0 or zh0.startswith("[die]") or zh0.startswith("[das]") or zh0.startswith("[der]"))
    is_form = bool(INF_RE.search(zh0)) and not de.startswith(("der ", "die ", "das "))
    b = None
    if is_plural or is_form:
        b = base_of(de)
        if not b:
            m = re.match(r"([a-zäöüß]+)", zh0)
            if m and m.group(1) in heads:
                b = m.group(1)
        if b:
            dropped.append((de, zh0[:36], b))
            continue
    keep.append(r)

print("dropped inflection entries:", len(dropped))
for d in dropped[:30]:
    print("  ", d)
json.dump(keep, open(P, "w", encoding="utf-8"), ensure_ascii=False)
print("LEX", len(LEX), "->", len(keep))
print("pos:", collections.Counter(r[9] for r in keep).most_common())
print("sample zh:", [r[2] for r in keep[:6]])

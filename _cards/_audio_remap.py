# -*- coding: utf-8 -*-
"""把旧音频按词条文本重映射到当前 LEX 下标。
原因：本轮删了 93 个词条、改了若干词形，LEX 下标整体前移，音频 w/<i>.opus、e/<i>.opus 与词不再对应。
输出到 _build/tts/audio_new，之后再替换 audio。"""
import json, os, re, shutil, sys

ROOT = r"C:\Users\Administrator\Documents\deepseek-harness\default-workspace"
D = os.path.join(ROOT, "_cards", "data")
SRC = os.path.join(ROOT, "_build", "tts", "audio")
DST = os.path.join(ROOT, "_build", "tts", "audio_new")

B = json.load(open(os.path.join(D, "LEX.json.bak"), encoding="utf-8"))
C = json.load(open(os.path.join(D, "LEX.json"), encoding="utf-8"))

def strip(s):
    return re.sub(r"^(der|die|das)\s+", "", s).lower()

exact = {r[0]: i for i, r in enumerate(B)}
low = {}
for i, r in enumerate(B):
    low.setdefault(r[0].lower(), i)
st = {}
for i, r in enumerate(B):
    st.setdefault(strip(r[0]), i)

def find_idx(de):
    if de in exact: return exact[de]
    if de.lower() in low: return low[de.lower()]
    s = strip(de)
    if s in st: return st[s]
    for k, i in st.items():          # 前缀近似（Abflussreinige → Abflussreiniger, programme → Programm）
        if k.startswith(s) or s.startswith(k):
            if abs(len(k) - len(s)) <= 3: return i
    return None

os.makedirs(os.path.join(DST, "w"), exist_ok=True)
os.makedirs(os.path.join(DST, "e"), exist_ok=True)
for d in ("p", "s", "x"):
    s = os.path.join(SRC, d)
    if os.path.isdir(s): shutil.copytree(s, os.path.join(DST, d), dirs_exist_ok=True)

wmiss = emap = 0
mapped = 0
for i, r in enumerate(C):
    j = find_idx(r[0])
    if j is None: continue
    mapped += 1
    for sub, name in (("w", "w"), ("e", "e")):
        s = os.path.join(SRC, sub, f"{j}.opus")
        if os.path.exists(s):
            shutil.copyfile(s, os.path.join(DST, sub, f"{i}.opus"))
        elif sub == "w":
            wmiss += 1
print("mapped", mapped, "of", len(C), "w-missing", wmiss)
print("w files", len(os.listdir(os.path.join(DST, "w"))), "e files", len(os.listdir(os.path.join(DST, "e"))))

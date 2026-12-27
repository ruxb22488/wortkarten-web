# -*- coding: utf-8 -*-
"""把视频摘要里被写成英语的德语词改回德语（gw 德语词 / kp 要点 / sg 逐句 / ti 标题）。
来源：2026-12-24 复核 VIDEOS.json 时发现的 17 个英文写法。
保留：Sweet Dreams（店名）、Who's Who（文章标题）、Wheel Map（项目名）、Park Ranger（德国官方职业名）、
      Student（德语 der Student）、Party / Ranger / in 等本来就是德语词的。
"""
import io, json, os, re, sys

D = r"C:\Users\Administrator\Documents\deepseek-harness\default-workspace\_cards\data"
P = os.path.join(D, "VIDEOS.json")

REPL = [
    (r"Student Activities", "Studentenaktivit\u00e4ten"),
    (r"Fitness Center", "Fitnesscenter"),
    (r"Information Center", "Informationszentrum"),
    (r"Yoga Course", "Yogakurs"),
    (r"Party Service", "Partyservice"),
    (r"Marketing Manager", "Marketingmanager"),
    (r"Personal Manager", "Personalmanager"),
    (r"Housemaster", "Hausmeister"),
    (r"Kite-Surfing", "Kitesurfen"),
    (r"\bsurfing\b", "Surfen"),
    (r"\bInspector\b", "Inspektor"),
    (r"\bcatalogue\b", "Katalog"),
    (r"\bcatalog\b", "Katalog"),
    (r"\bNominative\b", "Nominativ"),
    (r"\bHanover\b", "Hannover"),
    (r"\bHello\b", "Hallo"),
    (r"\bHi\b", "Hallo"),
]
PAT = [(re.compile(a), b) for a, b in REPL]


def fix(s):
    for rx, b in PAT:
        s = rx.sub(b, s)
    return s


def main():
    V = json.load(io.open(P, encoding="utf-8"))
    bak = P + ".bak_en"
    if not os.path.exists(bak):
        io.open(bak, "w", encoding="utf-8").write(io.open(P, encoding="utf-8").read())
    n_gw = n_kp = n_sg = n_ti = 0
    for v in V:
        gw2 = []
        for g in v.get("gw", []):
            g2 = fix(g)
            if g2 != g:
                n_gw += 1
            if g2 not in gw2:
                gw2.append(g2)
        v["gw"] = gw2
        kp2 = []
        for k in v.get("kp", []):
            k2 = fix(k)
            if k2 != k:
                n_kp += 1
            kp2.append(k2)
        v["kp"] = kp2
        for s in v.get("sg", []):
            t = fix(s[2])
            if t != s[2]:
                n_sg += 1
                s[2] = t
        t2 = fix(v.get("ti", ""))
        if t2 != v.get("ti", ""):
            n_ti += 1
            v["ti"] = t2
    io.open(P, "w", encoding="utf-8").write(json.dumps(V, ensure_ascii=False, separators=(",", ":")))
    print("gw changed", n_gw, "| kp changed", n_kp, "| sg changed", n_sg, "| ti changed", n_ti)
    # 复查：还有没有残留
    left = {}
    for v in V:
        for g in v.get("gw", []):
            if re.search(r"\b(Hello|Hi|Hanover|Nominative|Inspector|catalog|catalogue|surfing|Housemaster|Nominative)\b", g):
                left.setdefault(g, []).append(v["i"])
        for k in v.get("kp", []):
            if re.search(r"Fitness Center|Yoga Course|Housemaster|Party Service|Marketing Manager|Personal Manager|Student Activities|Information Center", k):
                left.setdefault(k[:40], []).append(v["i"])
    print("leftover:", left)


if __name__ == "__main__":
    main()

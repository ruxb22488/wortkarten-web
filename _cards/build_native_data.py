# -*- coding: utf-8 -*-
"""生成原生安卓版（wk_native）用的数据包：_build/wk_native/assets/wk.json

  words  : LEX 行 [term, forms, zh, ex, exZh, unit, theme, emoji, note, pos, kind]
  units  : UNITS 全量 [{id, lvl, n, de, zh, theme, gram[], phrases[[de,zh]]}]
  themes : {key: {zh, emoji, color}}
  books  : [{t, by, cat, p, mb, note, text, img}]
  scenes : SCENES 全量（16 个情景：lines / phr / quiz）
  gram   : GRAM（填空，60）+ GRAM_EXTRA（选择，45），统一成 [{k, lvl, t, q, a, opts, why}]
  videos : VIDEOS 去掉逐句转写 sg / cr / ls / rel（426 条，只留要点 kp + 关键词 gw）
"""
import json, io, os, sys

W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(W, "_cards", "data")
OUT = os.path.join(W, "_build", "wk_native", "assets", "wk.json")


def rd(name):
    return json.load(io.open(os.path.join(D, name), encoding="utf-8"))


def main():
    words = rd("LEX.json")
    units = rd("UNITS.json")
    themes = rd("THEMES.json")
    lib = rd("LIBRARY.json")
    scenes = rd("SCENES.json")
    conj = rd("CONJ.json")
    gram_fill = rd("GRAM.json")
    gram_choice = rd("GRAM_EXTRA.json")
    videos = rd("VIDEOS.json")
    handbook = rd("HANDBOOK.json")

    books = []
    for b in lib.get("books", []):
        books.append({
            "t": b.get("t", ""), "by": b.get("by", ""), "cat": b.get("cat", ""),
            "p": b.get("p", ""), "mb": b.get("mb", ""), "note": b.get("note", ""),
            "text": b.get("text", ""), "img": b.get("img", ""),
        })

    gram = []
    for g in gram_fill:
        gram.append({"k": "fill", "lvl": g.get("lvl", ""), "t": g.get("t", ""),
                     "q": g.get("s", ""), "a": g.get("a", []), "why": g.get("why", "")})
    for g in gram_choice:
        gram.append({"k": "choice", "lvl": g.get("lvl", ""), "t": g.get("t", ""),
                     "q": g.get("q", ""), "opts": g.get("opts", []), "a": g.get("a", 0),
                     "why": g.get("why", "")})

    vids = []
    sgs = []
    for v in videos:
        vids.append({k: v.get(k) for k in ("i", "lv", "un", "ut", "uz", "ti", "sc", "du", "kp", "gw", "cr", "ls")})
        sgs.append(v.get("sg") or [])

    senses = rd("SENSES.json") if os.path.exists(os.path.join(D, "SENSES.json")) else {}
    lesen = rd("LESEN_TDF.json") if os.path.exists(os.path.join(D, "LESEN_TDF.json")) else []

    data = {
        "senses": senses,
        "lesen": lesen,
        "words": words,
        "units": units,
        "themes": themes,
        "books": books,
        "scenes": scenes,
        "gram": gram,
        "videos": vids,
        "handbook": handbook,
        "conj": conj,
        "dino": (rd("DINO.json") if os.path.exists(os.path.join(D, "DINO.json")) else {"books": []}),
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with io.open(OUT, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    # 逐句转写单独放一个文件，原生版打开视频时才懒加载，避免启动时解析 16MB
    SG = os.path.join(os.path.dirname(OUT), "sg.json")
    with io.open(SG, "w", encoding="utf-8") as f:
        json.dump(sgs, f, ensure_ascii=False, separators=(",", ":"))
    print("wk.json  %.1f MB | words %d | units %d | books %d | scenes %d | gram %d | videos %d" % (
        os.path.getsize(OUT) / 1048576.0, len(words), len(units), len(books),
        len(scenes), len(gram), len(vids)))
    print("sg.json  %.1f MB | %d 条视频的逐句转写" % (os.path.getsize(SG) / 1048576.0, len(sgs)))
    return 0


sys.exit(main())

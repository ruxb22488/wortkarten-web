# -*- coding: utf-8 -*-
"""对被移出资料库的 28 本（无文字层/仅封面几行）做 OCR 抽样复核：
每本取 2 页（页码 = 总页数 // 3 起），用 RapidOCR 读，结果写 _cards/_ocr_review.json
用法：python _ocr_scan.py [起始序号] [结束序号]
"""
import json, os, sys, time
import numpy as np
import pypdfium2 as pdfium

ROOT = os.path.dirname(os.path.abspath(__file__))
tv = json.load(open(os.path.join(ROOT, "_pdf_textvol.json"), encoding="utf-8"))
lib = json.load(open(os.path.join(ROOT, "data", "LIBRARY.json"), encoding="utf-8"))
kept = {b["f"] for b in lib["books"]}
drop = [e for e in tv if "讲义" not in e["path"] and os.path.basename(e["path"]) not in kept]
drop.sort(key=lambda e: -e["size"])

OUT = os.path.join(ROOT, "_ocr_review.json")
done = {}
if os.path.exists(OUT):
    done = {d["f"]: d for d in json.load(open(OUT, encoding="utf-8"))}

a = int(sys.argv[1]) if len(sys.argv) > 1 else 0
b = int(sys.argv[2]) if len(sys.argv) > 2 else len(drop)

from rapidocr_onnxruntime import RapidOCR
engine = RapidOCR()

def ocr_page(path, idx, scale=2.0):
    pdf = pdfium.PdfDocument(path)
    page = pdf[idx]
    pil = page.render(scale=scale).to_pil()
    arr = np.array(pil.convert("RGB"))[:, :, ::-1]
    res, _ = engine(arr)
    lines = [r[1] for r in (res or []) if r and len(r) > 1 and str(r[1]).strip()]
    return lines

for n in range(a, min(b, len(drop))):
    e = drop[n]
    fn = os.path.basename(e["path"])
    if fn in done:
        continue
    t0 = time.time()
    pages = e["pages"]
    picks = sorted({max(0, min(pages - 1, pages // 3)), max(0, min(pages - 1, pages // 3 + 1))})
    rec = {"f": fn, "path": e["path"], "pages": pages, "chars0": e["chars"], "samples": []}
    for pi in picks:
        try:
            lines = ocr_page(e["path"], pi)
        except Exception as ex:
            lines = ["ERR " + str(ex)[:120]]
        rec["samples"].append({"page": pi + 1, "chars": sum(len(x) for x in lines), "text": " ".join(lines)[:400]})
    rec["sec"] = round(time.time() - t0, 1)
    done[fn] = rec
    json.dump(list(done.values()), open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("[%d/%d] %5.1fs p%-4d %s" % (n + 1, len(drop), rec["sec"], pages, fn[:60]), flush=True)
    for s in rec["samples"]:
        print("     p%d: %s" % (s["page"], s["text"][:110]), flush=True)

print("DONE", len(done))

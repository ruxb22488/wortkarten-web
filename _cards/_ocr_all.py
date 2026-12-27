# -*- coding: utf-8 -*-
"""全量 OCR：把资料库里 33 本没有文字层的 PDF 逐页 OCR（pypdfium2 渲染 + RapidOCR）。
输出：_cards/_ocr/<序号>.json  {"f":文件名, "pages":N, "text":[每页文本...], "done":[bool...]}
可断点续跑；每 20 页写盘一次，整本结束再写一次。
用法：python _ocr_all.py [workers]
"""
import json, os, sys, time
os.environ.setdefault("OMP_NUM_THREADS", "1")

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, "_ocr")
os.makedirs(OUT, exist_ok=True)

tv = json.load(open(os.path.join(ROOT, "_pdf_textvol.json"), encoding="utf-8"))
lib = json.load(open(os.path.join(ROOT, "data", "LIBRARY.json"), encoding="utf-8"))
kept = {b["f"] for b in lib["books"]}
books = [e for e in tv if "讲义" not in e["path"] and os.path.basename(e["path"]) not in kept]
books.sort(key=lambda e: -e["size"])
for i, e in enumerate(books):
    e["i"] = i
    e["out"] = os.path.join(OUT, "%02d.json" % i)

SCALE = 1.7

_eng = None
def eng():
    global _eng
    if _eng is None:
        from rapidocr_onnxruntime import RapidOCR
        _eng = RapidOCR(intra_op_num_threads=1, inter_op_num_threads=1)
    return _eng

def ocr_one(task):
    import numpy as np, pypdfium2 as pdfium
    i, page, path = task
    try:
        pdf = pdfium.PdfDocument(path)
        pil = pdf[page].render(scale=SCALE).to_pil()
        arr = np.array(pil.convert("RGB"))[:, :, ::-1]
        res, _ = eng()(arr)
        lines = [r[1] for r in (res or []) if r and len(r) > 1 and str(r[1]).strip()]
        txt = "\n".join(lines)
    except Exception:
        txt = ""
    return i, page, txt

def load_book(e):
    n = e["pages"]
    if os.path.exists(e["out"]):
        try:
            d = json.load(open(e["out"], encoding="utf-8"))
            if d.get("f") == os.path.basename(e["path"]) and len(d.get("text", [])) == n:
                if "done" not in d:
                    d["done"] = [bool(x) for x in d["text"]]
                return d
        except Exception:
            pass
    return {"f": os.path.basename(e["path"]), "pages": n, "text": [""] * n, "done": [False] * n}

def save(e, d):
    json.dump(d, open(e["out"], "w", encoding="utf-8"), ensure_ascii=False)

def main():
    from multiprocessing import Pool
    workers = int(sys.argv[1]) if len(sys.argv) > 1 else 10
    todo, full = [], 0
    for e in books:
        d = load_book(e)
        e["d"] = d
        if all(d["done"]):
            full += 1
            continue
        for p in range(e["pages"]):
            if not d["done"][p]:
                todo.append((e["i"], p, e["path"]))
    print("books full %d/%d, pages to OCR %d" % (full, len(books), len(todo)), flush=True)
    t0 = time.time(); cnt = 0; last = t0
    with Pool(workers) as pool:
        for i, page, txt in pool.imap_unordered(ocr_one, todo, chunksize=2):
            d = books[i]["d"]
            d["text"][page] = txt
            d["done"][page] = True
            cnt += 1
            if cnt % 20 == 0:
                save(books[i], d)
                if time.time() - last > 60:
                    el = time.time() - t0
                    print("%d/%d pages  %.1f s/page  eta %.0f min" % (cnt, len(todo), el / cnt, (len(todo) - cnt) * el / cnt / 60), flush=True)
                    last = time.time()
    for e in books:
        save(e, e["d"])
    print("DONE %d pages in %.1f min" % (cnt, (time.time() - t0) / 60), flush=True)

if __name__ == "__main__":
    main()

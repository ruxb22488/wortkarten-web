# -*- coding: utf-8 -*-
"""对扫描版 PDF 做 OCR：pypdfium2 渲染页面 → RapidOCR。
用法：python _ocr_pdf.py <pdf路径> <起始页(0基)> <页数> [scale]
"""
import sys, time
import numpy as np
import pypdfium2 as pdfium
from rapidocr_onnxruntime import RapidOCR

def ocr_pages(path, start=0, count=3, scale=2.0):
    pdf = pdfium.PdfDocument(path)
    n = len(pdf)
    start = max(0, min(start, n - 1))
    end = min(n, start + count)
    engine = RapidOCR()
    out = []
    for i in range(start, end):
        page = pdf[i]
        pil = page.render(scale=scale).to_pil()
        arr = np.array(pil.convert("RGB"))[:, :, ::-1]
        res, _ = engine(arr)
        lines = [r[1] for r in (res or []) if r and len(r) > 1 and str(r[1]).strip()]
        out.append({"page": i + 1, "chars": sum(len(x) for x in lines), "lines": lines})
    return {"pages": n, "start": start + 1, "end": end, "result": out}

if __name__ == "__main__":
    p = sys.argv[1]
    start = int(sys.argv[2]) if len(sys.argv) > 2 else 0
    count = int(sys.argv[3]) if len(sys.argv) > 3 else 3
    scale = float(sys.argv[4]) if len(sys.argv) > 4 else 2.0
    t0 = time.time()
    r = ocr_pages(p, start, count, scale)
    print("PAGES %d  OCRED %d-%d  %.1fs" % (r["pages"], r["start"], r["end"], time.time() - t0))
    for pg in r["result"]:
        print("--- p%d (%d chars)" % (pg["page"], pg["chars"]))
        print(" | ".join(pg["lines"])[:600])

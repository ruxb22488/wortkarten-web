# -*- coding: utf-8 -*-
"""统计每个 PDF 全文可提取字符数（只统计有文字层的）"""
import os, json
from pypdf import PdfReader
import logging
logging.getLogger("pypdf").setLevel(logging.ERROR)

pdfs = []
for root in [r"E:\BaiduNetdiskDownload", r"E:\德语"]:
    for dp, dn, fn in os.walk(root):
        for f in fn:
            if f.lower().endswith(".pdf"):
                pdfs.append(os.path.join(dp, f))
pdfs.sort()
out = []
for p in pdfs:
    try:
        r = PdfReader(p)
        n = len(r.pages)
        txt = ""
        for i in range(n):
            try:
                txt += (r.pages[i].extract_text() or "") + "\n"
            except Exception:
                pass
        out.append({"path": p, "pages": n, "chars": len(txt.strip()), "size": os.path.getsize(p)})
        print("%4d pages %7d chars  %s" % (n, len(txt.strip()), os.path.basename(p)[:60]), flush=True)
    except Exception as e:
        print("ERR", os.path.basename(p), str(e)[:60])
json.dump(out, open(r"_cards\_pdf_textvol.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print("total chars", sum(x["chars"] for x in out))

# -*- coding: utf-8 -*-
"""资料库「看图」：把 图解词典 + 绘本漫画 两类 PDF 的页面渲染成 WebP，
   放进 _build/wk/assets/img/lib/<书序号>/<页>.webp，并把页数写回 LIBRARY.json 的 img 字段。

   参数：480px 宽 / WebP q45（实测 1 页 10~70KB，OCR 仍能读出图上文字）。
   可重复运行：已存在且页数一致的目录跳过。
"""
import io, json, os, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBP = os.path.join(ROOT, "_cards", "data", "LIBRARY.json")
OUT = os.path.join(ROOT, "_build", "wk", "assets", "img", "lib")
CATS = ("图解词典", "绘本漫画")
W, Q = 480, 45


def main():
    import pypdfium2 as pdfium
    lib = json.load(io.open(LIBP, encoding="utf-8"))
    books = lib["books"]
    os.makedirs(OUT, exist_ok=True)
    total = 0
    rendered = 0
    t0 = time.time()
    for bi, b in enumerate(books):
        if b.get("cat") not in CATS:
            continue
        src = os.path.join("E:\\", b.get("rel", ""))
        if not os.path.exists(src):
            print("skip (missing pdf):", b["t"][:40], flush=True)
            continue
        d = os.path.join(OUT, str(bi))
        os.makedirs(d, exist_ok=True)
        doc = pdfium.PdfDocument(src)
        n = len(doc)
        have = len([f for f in os.listdir(d) if f.endswith(".webp")])
        if have != n:
            for i in range(n):
                f = os.path.join(d, "%d.webp" % (i + 1))
                if os.path.exists(f):
                    continue
                pg = doc[i]
                img = pg.render(scale=W / pg.get_size()[0]).to_pil().convert("RGB")
                img.save(f, "WEBP", quality=Q, method=4)
                rendered += 1
                if rendered % 100 == 0:
                    print("  ... %d pages, %.0fs" % (rendered, time.time() - t0), flush=True)
        doc.close()
        b["img"] = n
        total += n
        print("%2d %s %-30s %4dp (%d cached)" % (bi, b["cat"], b["t"][:30], n, have), flush=True)
    json.dump(lib, io.open(LIBP, "w", encoding="utf-8"), ensure_ascii=False)
    size = sum(os.path.getsize(os.path.join(dp, f)) for dp, _, fs in os.walk(OUT) for f in fs)
    print("TOTAL pages %d, rendered now %d, size %.1f MB, %.0fs" % (total, rendered, size / 1048576.0, time.time() - t0))


main()

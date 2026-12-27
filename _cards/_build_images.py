# -*- coding: utf-8 -*-
"""资料库「看图」：把 图解词典 + 绘本漫画 两类 PDF 的页面渲染成 WebP，
   放进 _build/wk/assets/img/lib/<书序号>/<页>.webp，并把页数写回 LIBRARY.json 的 img 字段。

   默认：480px 宽 / WebP q45（实测 1 页 10~70KB，OCR 仍能读出图上文字）。
   高清：python _build_images.py --w 1600 --q 92 --force
        （--w 0 = 按 PDF 页面原始点数的 2 倍渲染，即 scale 2.0）

   参数：
     --w N      渲染宽度像素；0 = 用 PDF 页面宽度 × --scale
     --scale S  --w 0 时的倍率，默认 2.0
     --q Q      WebP 质量，默认 45
     --force    已存在也重新渲染（默认：页数一致就跳过）
     --native   每页按「内嵌图片原始像素宽度 / 页面点数」渲染（不低于 --scale），拉满清晰度
     --lossless WebP 无损压缩（体积最大，画质最好）
     --only i   只渲染第 i 本书（可重复）

   源 PDF 路径来自 LIBRARY.json 的 rel 字段，拼在 E:\\ 后面。
"""
import io, json, os, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBP = os.path.join(ROOT, "_cards", "data", "LIBRARY.json")
OUT = os.path.join(ROOT, "_build", "wk", "assets", "img", "lib")
CATS = ("图解词典", "绘本漫画")
W, Q = 480, 45
SCALE = 2.0
FORCE = False
ONLY = set()
NATIVE = False
LOSSLESS = False
MAXSCALE = 6.0


def arg():
    global W, Q, SCALE, FORCE, NATIVE, LOSSLESS
    a = sys.argv[1:]
    i = 0
    while i < len(a):
        k = a[i]
        if k == "--w":
            W = int(a[i + 1]); i += 2
        elif k == "--q":
            Q = int(a[i + 1]); i += 2
        elif k == "--scale":
            SCALE = float(a[i + 1]); i += 2
        elif k == "--force":
            FORCE = True; i += 1
        elif k == "--native":
            NATIVE = True; i += 1
        elif k == "--lossless":
            LOSSLESS = True; i += 1
        elif k == "--only":
            ONLY.add(int(a[i + 1])); i += 2
        else:
            print("unknown arg", k); sys.exit(2)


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
        if ONLY and bi not in ONLY:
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
        if have != n or FORCE:
            for i in range(n):
                f = os.path.join(d, "%d.webp" % (i + 1))
                if os.path.exists(f) and not FORCE:
                    continue
                pg = doc[i]
                pw = pg.get_size()[0]
                if NATIVE:
                    # 内嵌图片的原始像素宽度 / 页面点数 = 原生倍率（不低于 SCALE）
                    nat = 0.0
                    try:
                        for o in pg.get_objects():
                            if o.type == 3:
                                nat = max(nat, o.get_px_size()[0] / pw)
                    except Exception:
                        pass
                    sc = min(MAXSCALE, max(nat, SCALE))
                else:
                    sc = (W / pw) if W > 0 else SCALE
                img = pg.render(scale=sc).to_pil().convert("RGB")
                if LOSSLESS:
                    img.save(f, "WEBP", lossless=True, method=6)
                else:
                    img.save(f, "WEBP", quality=Q, method=4)
                rendered += 1
                if rendered % 50 == 0:
                    print("  ... %d pages, %.0fs" % (rendered, time.time() - t0), flush=True)
        doc.close()
        b["img"] = n
        total += n
        print("%2d %s %-30s %4dp (%d cached)" % (bi, b["cat"], b["t"][:30], n, have), flush=True)
    json.dump(lib, io.open(LIBP, "w", encoding="utf-8"), ensure_ascii=False)
    size = sum(os.path.getsize(os.path.join(dp, f)) for dp, _, fs in os.walk(OUT) for f in fs)
    print("TOTAL pages %d, rendered now %d, size %.1f MB, %.0fs" % (total, rendered, size / 1048576.0, time.time() - t0))


arg()
main()

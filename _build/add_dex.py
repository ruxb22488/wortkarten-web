# -*- coding: utf-8 -*-
"""把 d8 产出的 classes.dex 塞进 aapt2 生成的 base.apk。
   用法: python add_dex.py <base.apk> <classes.dex> <out.apk>"""
import os
import shutil
import sys
import zipfile

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(BASE, "out")

def main():
    if len(sys.argv) >= 4:
        base_apk, dex, out = sys.argv[1], sys.argv[2], sys.argv[3]
    else:
        base_apk = os.path.join(OUT, "base.apk")
        dex = os.path.join(OUT, "dex", "classes.dex")
        out = os.path.join(OUT, "unsigned.apk")

    if not os.path.exists(base_apk):
        raise SystemExit("缺少 base.apk: " + base_apk)
    if not os.path.exists(dex):
        raise SystemExit("缺少 classes.dex: " + dex)

    shutil.copyfile(base_apk, out)
    with zipfile.ZipFile(out, "a", zipfile.ZIP_DEFLATED) as z:
        z.write(dex, "classes.dex")

    with zipfile.ZipFile(out) as z:
        names = z.namelist()
        print("entries:", len(names))
        for need in ("classes.dex", "assets/index.html", "AndroidManifest.xml", "resources.arsc"):
            print(("  OK  " if need in names else "  MISS"), need)
        bad = [n for n in names if n.endswith((".mp3", ".mp4", ".pdf"))]
        print("  媒体/PDF 条目:", len(bad))


if __name__ == "__main__":
    main()

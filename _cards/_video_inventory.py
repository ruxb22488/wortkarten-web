# -*- coding: utf-8 -*-
"""盘点 E:\德语 与 E:\BaiduNetdiskDownload 的视频：路径 / 大小 / 时长 / 分辨率"""
import os, json, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

FFPROBE = r"C:\Users\Administrator\tools\ffmpeg\bin\ffprobe.exe"
ROOTS = [r"E:\德语", r"E:\BaiduNetdiskDownload"]
EXT = (".mp4", ".mkv", ".avi", ".mov", ".flv", ".wmv", ".m4v", ".ts")

files = []
for root in ROOTS:
    for dp, dn, fn in os.walk(root):
        for f in fn:
            if f.lower().endswith(EXT):
                files.append(os.path.join(dp, f))
files.sort()
print("files:", len(files), flush=True)

def probe(p):
    try:
        r = subprocess.run([FFPROBE, "-v", "error", "-select_streams", "v:0", "-show_entries",
                            "stream=width,height,codec_name:format=duration,size,bit_rate",
                            "-of", "json", p], capture_output=True, text=True, timeout=60)
        d = json.loads(r.stdout or "{}")
        st = (d.get("streams") or [{}])[0]
        fm = d.get("format") or {}
        return {"path": p, "dur": float(fm.get("duration") or 0), "size": int(fm.get("size") or 0),
                "w": st.get("width"), "h": st.get("height"), "codec": st.get("codec_name")}
    except Exception as e:
        return {"path": p, "dur": 0, "size": os.path.getsize(p), "err": str(e)[:80]}

with ThreadPoolExecutor(max_workers=12) as ex:
    rows = list(ex.map(probe, files))

rows.sort(key=lambda x: x["path"])
json.dump(rows, open(r"_cards\_video_inventory.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
tot = sum(r["dur"] for r in rows)
print("total duration h: %.1f" % (tot / 3600), "| total GB: %.2f" % (sum(r["size"] for r in rows) / 1e9))
import collections
byroot = collections.Counter()
for r in rows:
    key = r["path"].split("\\")[1] if r["path"].count("\\") > 1 else "?"
    byroot[key] += 1
print(byroot)
# duration distribution
buckets = collections.Counter()
for r in rows:
    m = r["dur"] / 60
    buckets["<5min" if m < 5 else "5-15" if m < 15 else "15-30" if m < 30 else "30-60" if m < 60 else "60+"] += 1
print(buckets)
for r in rows[:5]:
    print("%6.1f min %5dx%-5s %s" % (r["dur"] / 60, r["w"] or 0, r["h"], os.path.basename(r["path"])))

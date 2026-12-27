# -*- coding: utf-8 -*-
"""把还没摘要的转写分成批次文件，供 LLM 摘要使用。
用法: python _cards/_mk_batches.py [batch_size] [max_videos]
输出: _cards/_asr/_batches/b<首个idx>_<末个idx>.txt
"""
import os, json, sys, glob

ROOT = r"C:\Users\Administrator\Documents\deepseek-harness\default-workspace"
ASR = os.path.join(ROOT, r"_cards\_asr")
BDIR = os.path.join(ASR, "_batches")
os.makedirs(BDIR, exist_ok=True)

vids = json.load(open(os.path.join(ROOT, r"_cards\data\VIDEOS.json"), encoding="utf-8"))
size = int(sys.argv[1]) if len(sys.argv) > 1 else 16
maxv = int(sys.argv[2]) if len(sys.argv) > 2 else 10 ** 9

done = set()
for sp in glob.glob(os.path.join(ASR, "_summ_*.json")):
    try:
        sd = json.load(open(sp, encoding="utf-8"))
        for it in (sd.get("items") if isinstance(sd, dict) else sd) or []:
            done.add(int(it["i"]))
    except Exception as e:
        print("skip bad summary", os.path.basename(sp), e)

todo = [v for v in vids if v["sg"] and v["i"] not in done][:maxv]
batches = [todo[i:i + size] for i in range(0, len(todo), size)]
for b in batches:
    name = "b%03d_%03d" % (b[0]["i"], b[-1]["i"])
    lines = []
    for v in b:
        txt = " ".join(s[2] for s in v["sg"])
        if len(txt) > 14000: txt = txt[:14000] + "……"
        lines.append("### [%d] %s · %s · %s · %s（%d 分钟）\n%s\n" % (
            v["i"], v["lv"], v["ls"], v["sc"], v["ti"], round(v["du"]), txt))
    open(os.path.join(BDIR, name + ".txt"), "w", encoding="utf-8").write("\n".join(lines))
    print(name, len(b), sum(len(x) for x in lines) // 1000, "k字符")
print("summarized", len(done), "| transcripts", sum(1 for v in vids if v["sg"]), "| batches", len(batches))

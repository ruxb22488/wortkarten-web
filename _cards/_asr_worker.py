# -*- coding: utf-8 -*-
"""批量转写（抢占式队列，多个进程并行）
用法: python _cards/_asr_worker.py <worker_id>
输出: _cards/_asr/<idx>.json  {idx, path, dur, model, segs: [[start,end,text],...]}
"""
import os, sys, json, time, traceback

ROOT = r"C:\Users\Administrator\Documents\deepseek-harness\default-workspace"
MODEL = os.path.join(ROOT, r"_cards\_wmodels\small")
INV = os.path.join(ROOT, r"_cards\_video_inventory.json")
OUTDIR = os.path.join(ROOT, r"_cards\_asr")
CLAIMS = os.path.join(OUTDIR, "_claims")
LOG = os.path.join(OUTDIR, "_log_w%s.txt" % sys.argv[1])

wid = sys.argv[1]
os.makedirs(CLAIMS, exist_ok=True)
rows = json.load(open(INV, encoding="utf-8"))

def log(msg):
    with open(LOG, "a", encoding="utf-8") as f:
        f.write("%s %s\n" % (time.strftime("%H:%M:%S"), msg))

from faster_whisper import WhisperModel
t0 = time.time()
DEVICE = os.environ.get("ASR_DEVICE", "cpu")
THREADS = int(os.environ.get("ASR_THREADS", "5"))
model = WhisperModel(MODEL, device=DEVICE, compute_type="int8" if DEVICE == "cpu" else "int8_float16",
                     cpu_threads=THREADS, num_workers=1)
log("model loaded %.1fs, device %s threads %d" % (time.time() - t0, DEVICE, THREADS))

PROMPT = "以下是德语课堂的中文讲解，简体中文，夹杂德语单词、例句和语法术语。"
done_sec = 0.0; t_start = time.time(); n_ok = 0

def claim(i):
    cp = os.path.join(CLAIMS, "%03d.claim" % i)
    try:
        fd = os.open(cp, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
        os.write(fd, ("%s %s" % (wid, time.time())).encode()); os.close(fd)
        return True
    except FileExistsError:
        # 认领超过 20 分钟且没有输出 → 认为原 worker 死了，接手
        try:
            age = time.time() - os.path.getmtime(cp)
            if age > 1200 and not os.path.exists(os.path.join(OUTDIR, "%03d.json" % i)):
                os.remove(cp)
                return claim(i)
        except Exception:
            pass
        return False

while True:
    got = None
    for i in range(len(rows)):
        if os.path.exists(os.path.join(OUTDIR, "%03d.json" % i)):
            continue
        if claim(i):
            got = i; break
    if got is None:
        # 可能还有别的 worker 正在跑最后一个；等一会儿再确认队列空了
        pending = [i for i in range(len(rows)) if not os.path.exists(os.path.join(OUTDIR, "%03d.json" % i))]
        if pending:
            time.sleep(30); continue
        break
    r = rows[got]
    out = os.path.join(OUTDIR, "%03d.json" % got)
    t1 = time.time()
    try:
        segs, info = model.transcribe(r["path"], language="zh", beam_size=1, best_of=1,
                                      vad_filter=True, vad_parameters=dict(min_silence_duration_ms=400),
                                      condition_on_previous_text=False, initial_prompt=PROMPT,
                                      no_speech_threshold=0.6, compression_ratio_threshold=2.4,
                                      log_prob_threshold=-1.0, temperature=0.0)
        out_segs = []
        for s in segs:
            txt = s.text.strip()
            if txt:
                out_segs.append([round(s.start, 1), round(s.end, 1), txt])
        d = {"idx": got, "path": r["path"], "dur": r.get("dur") or info.duration, "model": "small",
             "lang": info.language, "segs": out_segs}
        tmp = out + ".tmp"
        json.dump(d, open(tmp, "w", encoding="utf-8"), ensure_ascii=False)
        os.replace(tmp, out)
        done_sec += r.get("dur") or 0; n_ok += 1
        sp = done_sec / max(1.0, time.time() - t_start)
        log("ok %03d %5.1fmin %.0fs segs=%d | %.1fx realtime, done %.1fh" % (
            got, (r.get("dur") or 0) / 60, time.time() - t1, len(out_segs), sp, done_sec / 3600))
    except Exception as e:
        log("ERR %03d %s" % (got, traceback.format_exc()[:500]))
        try:
            os.remove(os.path.join(CLAIMS, "%03d.claim" % got))
        except Exception:
            pass
        time.sleep(2)
log("DONE worker %s, %d videos" % (wid, n_ok))

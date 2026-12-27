import json, os, re, io

W = r"C:\Users\Administrator\Documents\deepseek-harness\default-workspace"
D = os.path.join(W, "_cards", "data")
A = os.path.join(W, "_build", "wk", "assets", "audio")
ok = True

def fail(msg):
    global ok
    ok = False
    print("FAIL", msg)

def load(n):
    with open(os.path.join(D, n), encoding="utf-8") as f:
        return json.load(f)

# 1. html 可由 src 复现、无残留占位符
shell = io.open(os.path.join(W, "_cards", "shell.html"), encoding="utf-8").read()
src = lambda n: io.open(os.path.join(W, "_cards", "src", n), encoding="utf-8").read()
safe = lambda s: s.replace("</script", "<\\/script")
views = src("views.js").replace("/*__EXTRA__*/", src("extra.js").rstrip())
html = (shell.replace("/*__CSS__*/", src("style.css"))
             .replace("/*__DATA__*/", safe(src("data.js")).rstrip())
             .replace("/*__ENGINE__*/", safe(src("engine.js")).rstrip())
             .replace("/*__VIEWS__*/", safe(views).rstrip()))
cur = io.open(os.path.join(W, "deutsch-wortkarten.html"), encoding="utf-8", newline="").read()
print("[1] html == build(shell,src):", html == cur, "| %d chars, %d script blocks" % (len(cur), len(re.findall(r"<script>", cur))))
if html != cur: fail("html != build(src)")
for ph in ["/*__CSS__*/", "/*__DATA__*/", "/*__ENGINE__*/", "/*__VIEWS__*/", "/*__EXTRA__*/"]:
    if ph in cur: fail("leftover placeholder " + ph)

# 2. LEX
lex = load("LEX.json")
bad = [i for i, w in enumerate(lex) if len(w) != 11 or not str(w[0]).strip() or not str(w[2]).strip()]
print("[2] LEX", len(lex), "malformed", len(bad), "| no-example", sum(1 for w in lex if not str(w[3]).strip()))
if bad: fail("LEX malformed rows %s" % bad[:5])
unitmap = {}
for w in lex: unitmap[w[5].split("-")[0]] = unitmap.get(w[5].split("-")[0], 0) + 1
print("    unit prefixes:", dict(sorted(unitmap.items())), "| distinct unit strings:", len({w[5] for w in lex}))

# 3. audio：w 必须覆盖全部词；e 必须等于「有例句的词」的下标
def aset(sub):
    return {int(f[:-5]) for f in os.listdir(os.path.join(A, sub)) if f.endswith(".opus")}
wset, eset = aset("w"), aset("e")
want_e = {i for i, w in enumerate(lex) if str(w[3]).strip()}
print("[3] audio w", len(wset), "== 0..N-1:", wset == set(range(len(lex))), "| e", len(eset), "== words-with-example:", eset == want_e)
if wset != set(range(len(lex))): fail("audio w mismatch")
if eset != want_e: fail("audio e mismatch")
for sub in ("w", "e", "p", "s", "x"):
    p = os.path.join(A, sub); fs = os.listdir(p)
    tiny = [f for f in fs if os.path.getsize(os.path.join(p, f)) < 100]
    if tiny: fail("%s tiny files %s" % (sub, tiny[:3]))
print("    totals:", {s: len(os.listdir(os.path.join(A, s))) for s in ("w", "e", "p", "s", "x")})

# 4. VIDEOS
vids = load("VIDEOS.json")
kplen = {}
for v in vids: kplen[len(v.get("kp", []))] = kplen.get(len(v.get("kp", [])), 0) + 1
print("[4] VIDEOS", len(vids), "| kp len dist", dict(sorted(kplen.items())),
      "| gw empty", [v["i"] for v in vids if not v.get("gw")])
print("    hours %.2f | segs %d | chars %d | un matched %d | lv %s" % (
    sum(float(v["du"]) for v in vids) / 60, sum(len(v["sg"]) for v in vids),
    sum(len(str(s[2])) for v in vids for s in v["sg"]), sum(1 for v in vids if v.get("un")),
    {k: sum(1 for v in vids if v["lv"] == k) for k in sorted({v["lv"] for v in vids})}))
badt = []
for v in vids:
    prev, lim = -1.0, float(v["du"]) * 60
    for s in v["sg"]:
        if not (isinstance(s, list) and len(s) == 3 and s[0] <= s[1] and s[0] >= prev - 1e-6):
            badt.append((v["i"], s)); break
        prev = s[1]
    else:
        if prev > lim + 3.5: badt.append((v["i"], "end>dur", prev, lim))
print("    timestamp violations:", len(badt), badt[:3])
if badt: fail("timestamps %s" % badt[:3])
if sum(1 for v in vids if not v.get("sg")): fail("video without transcript")

# 5. SCENES
scn = load("SCENES.json")
print("[5] SCENES", len(scn), "| lines", sum(len(s["lines"]) for s in scn), "| phr", sum(len(s["phr"]) for s in scn), "| quiz", sum(len(s["quiz"]) for s in scn))
for s in scn:
    if len(s["quiz"]) < 3: fail("scene %s quiz<3" % s["id"])

# 6. LIBRARY
lib = load("LIBRARY.json"); b, h = lib["books"], lib["handouts"]
print("[6] LIBRARY books", len(b), "text>0", sum(1 for x in b if x.get("text")), ">200", sum(1 for x in b if len(x.get("text") or "") > 200),
      "chars", sum(len(x.get("text") or "") for x in b), "| handouts", len(h), "text", sum(len(x.get("text") or "") for x in h))
if len(b) != 42 or len(h) != 0: fail("library counts")

print("\nAUDIT", "PASS" if ok else "FAIL")

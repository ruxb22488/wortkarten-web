# -*- coding: utf-8 -*-
r"""把 Wortkarten 两个版本发到两个新仓库（v1.6.2）：

  ruxb22488/wortkarten-web      public   从老仓库 template 生成（HTML + img/ 秒拷），
                                          删掉安卓相关的目录，换成三语 README
  ruxb22488/wortkarten-android  public   Java 源码 + tools + 三语 README + assets/wk.json，
                                          Release v1.6.2 上传 Wortkarten-1.6.2.apk

前置：老仓库已发 v1.6.2（_cards/_gh_publish.py 先跑完，CHANGELOG 里已有 v1.6.2 一节）。
用法: python _cards/_gh_publish_two.py [--dry]
"""
import os, sys, io, json, base64, time, argparse
import requests

W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OWNER = "ruxb22488"
OLD = "deutsch-wortkarten"
WEB = "wortkarten-web"
AND = "wortkarten-android"
GH = "https://api.github.com"
API_OLD = "%s/repos/%s/%s" % (GH, OWNER, OLD)
API_WEB = "%s/repos/%s/%s" % (GH, OWNER, WEB)
API_AND = "%s/repos/%s/%s" % (GH, OWNER, AND)
TAG = "v1.6.2"

tok = open(os.path.join(os.path.expanduser("~"), ".gh_wortkarten_token")).read().strip()
S = requests.Session()
S.headers.update({"Authorization": "token " + tok, "User-Agent": "wortkarten-bot",
                  "Accept": "application/vnd.github+json"})

ap = argparse.ArgumentParser()
ap.add_argument("--dry", action="store_true")
a = ap.parse_args()

LAST = [0.0]


def pace():
    w = LAST[0] + 0.85 - time.time()
    if w > 0:
        time.sleep(w)
    LAST[0] = time.time()


def call(method, url, **kw):
    r = None
    for _ in range(8):
        pace()
        r = S.request(method, url, timeout=600, **kw)
        if r.status_code == 403 and "rate limit" in r.text.lower():
            print("  403 rate limit, sleep 60s", flush=True)
            time.sleep(60)
            continue
        if r.status_code >= 500:
            print("  %d retry in 5s" % r.status_code, flush=True)
            time.sleep(5)
            continue
        return r
    return r


def get_json(url):
    r = call("GET", url)
    r.raise_for_status()
    return r.json()


def changelog_body():
    cl = io.open(os.path.join(W, "CHANGELOG.md"), encoding="utf-8").read()
    if ("## " + TAG) in cl:
        body = cl.split("## " + TAG, 1)[1].split("\n## ")[0]
        return ("## " + TAG + body).strip()
    return cl.strip()


# ---------------------------------------------------------------- 文件清单
NATIVE_FILES = [
    ("_cards/README_android.md", "README.md"),
    ("CHANGELOG.md", "CHANGELOG.md"),
    ("_build/wk_native/AndroidManifest.xml", "app/src/main/AndroidManifest.xml"),
    ("_build/wk_native/java/com/dsh/wortkarten/MainActivity.java", "app/src/main/java/com/dsh/wortkarten/MainActivity.java"),
    ("_build/wk_native/java/com/dsh/wortkarten/Data.java", "app/src/main/java/com/dsh/wortkarten/Data.java"),
    ("_build/wk_native/java/com/dsh/wortkarten/Speaker.java", "app/src/main/java/com/dsh/wortkarten/Speaker.java"),
    ("_build/wk_native/java/com/dsh/wortkarten/ReaderActivity.java", "app/src/main/java/com/dsh/wortkarten/ReaderActivity.java"),
    ("_build/wk_native/java/com/dsh/wortkarten/ImageActivity.java", "app/src/main/java/com/dsh/wortkarten/ImageActivity.java"),
    ("_build/wk_native/java/com/dsh/wortkarten/StudyActivity.java", "app/src/main/java/com/dsh/wortkarten/StudyActivity.java"),
    ("_build/wk_native/java/com/dsh/wortkarten/Sync.java", "app/src/main/java/com/dsh/wortkarten/Sync.java"),
    ("_build/wk_native/java/com/dsh/wortkarten/TestActivity.java", "app/src/main/java/com/dsh/wortkarten/TestActivity.java"),
    ("_build/build_wk_native.ps1", "tools/build_apk.ps1"),
    ("_cards/build_native_data.py", "tools/build_native_data.py"),
    ("_build/strip_enclosing.py", "tools/strip_enclosing.py"),
    ("_build/wk_native/assets/wk.json", "app/src/main/assets/wk.json"),
    ("_build/wk_native/assets/sg.json", "app/src/main/assets/sg.json"),
]
# res 下所有文件
resroot = os.path.join(W, "_build", "wk_native", "res")
for d, _, fs in os.walk(resroot):
    for f in fs:
        p = os.path.join(d, f)
        rel = os.path.relpath(p, resroot).replace("\\", "/")
        NATIVE_FILES.append(("_build/wk_native/res/" + rel, "app/src/main/res/" + rel))

print("native repo files: %d" % len(NATIVE_FILES))
for src, dst in NATIVE_FILES:
    print("   %-70s %8.2f MB" % (dst, os.path.getsize(os.path.join(W, src)) / 1048576))
if a.dry:
    sys.exit(0)


# ---------------------------------------------------------------- 0) 老仓库设成 template
r = call("PATCH", API_OLD, json={"is_template": True})
print("template flag:", r.status_code)

# ---------------------------------------------------------------- 1) web 仓库
r = call("POST", API_OLD + "/generate", json={
    "owner": OWNER, "name": WEB, "private": False,
    "description": "Wortkarten 词卡 · 德语学习离线 App（HTML 单文件网页版）"})
if r.status_code == 201:
    print("web repo created:", r.json().get("html_url"))
elif r.status_code == 422:
    print("web repo already exists")
else:
    sys.exit("create web repo failed: %d %s" % (r.status_code, r.text[:300]))

# 1a) 改 web 仓库的树：删 _build / HANDOFF / DAILY / _gh_*.py / 两个 README 源文件，换 README.md
ref = get_json(API_WEB + "/git/ref/heads/main")
parent = ref["object"]["sha"]
base = get_json(API_WEB + "/git/commits/" + parent)["tree"]["sha"]
tree = get_json(API_WEB + "/git/trees/" + base + "?recursive=1")["tree"]
DROP_PREFIX = ("_build/",)
DROP_EXACT = {"HANDOFF-Wortkarten.md", "DAILY.md",
              "_cards/_gh_feedback.py", "_cards/_gh_publish.py", "_cards/_gh_daily.py",
              "_cards/README_web.md", "_cards/README_android.md"}
del_paths = []
for t in tree:
    if t["type"] != "blob":
        continue
    p = t["path"]
    if p.startswith(DROP_PREFIX) or p in DROP_EXACT:
        del_paths.append(p)
print("web repo: deleting %d files" % len(del_paths))


def blob(api, data):
    r = call("POST", api + "/git/blobs", json={"content": base64.b64encode(data).decode(), "encoding": "base64"})
    r.raise_for_status()
    return r.json()["sha"]


entries = [{"path": p, "mode": "100644", "type": "blob", "sha": None} for p in del_paths]
readme = open(os.path.join(W, "_cards", "README_web.md"), "rb").read()
cl_data = open(os.path.join(W, "CHANGELOG.md"), "rb").read()
entries.append({"path": "README.md", "mode": "100644", "type": "blob", "sha": blob(API_WEB, readme)})
entries.append({"path": "CHANGELOG.md", "mode": "100644", "type": "blob", "sha": blob(API_WEB, cl_data)})

r = call("POST", API_WEB + "/git/trees", json={"tree": entries, "base_tree": base})
print("web tree:", r.status_code, r.text[:120])
if r.status_code != 201:
    sys.exit("web tree failed")
new_tree = r.json()["sha"]
r = call("POST", API_WEB + "/git/commits", json={"message": "Wortkarten %s：HTML 网页版仓库（三语 README）" % TAG, "tree": new_tree, "parents": [parent]})
print("web commit:", r.status_code)
if r.status_code != 201:
    sys.exit("web commit failed")
r = call("PATCH", API_WEB + "/git/refs/heads/main", json={"sha": r.json()["sha"], "force": False})
print("web ref:", r.status_code)


def release(api, assets):
    body = changelog_body()
    r = call("POST", api + "/releases", json={
        "tag_name": TAG, "name": "Wortkarten " + TAG.lstrip("v"), "body": body,
        "draft": False, "prerelease": False})
    if r.status_code == 201:
        rel = r.json()
    elif r.status_code == 422:
        rel = get_json(api + "/releases/tags/" + TAG)
        print("  release exists, reuse")
    else:
        sys.exit("release failed: %d %s" % (r.status_code, r.text[:200]))
    up = rel["upload_url"].split("{")[0]
    for path, name, ctype in assets:
        for old in rel.get("assets", []):
            if old.get("name") == name:
                call("DELETE", api + "/releases/assets/%d" % old["id"])
        size = os.path.getsize(path)
        print("  uploading", name, size, "bytes", flush=True)
        t0 = time.time()
        with open(path, "rb") as fh:
            hh = {"Content-Type": ctype, "Content-Length": str(size)}
            r2 = S.post(up + "?name=" + name, headers=hh, data=fh, timeout=7200)
        print("  asset", r2.status_code, "%.0fs" % (time.time() - t0), flush=True)
        if r2.status_code != 201:
            sys.exit("asset upload failed: " + name)
        print("  URL", r2.json()["browser_download_url"])
    print("  release:", rel.get("html_url"))
    return rel


print("web release:")
release(API_WEB, [(os.path.join(W, "deutsch-wortkarten.html"), "deutsch-wortkarten.html", "text/html; charset=utf-8")])

# ---------------------------------------------------------------- 2) android 仓库（public）
r = call("POST", GH + "/user/repos", json={
    "name": AND, "private": False, "has_issues": True,
    "description": "Wortkarten 词卡 · 德语学习离线 App（Java 原生安卓版，无 WebView）"})
if r.status_code == 201:
    print("android repo created:", r.json().get("html_url"))
elif r.status_code == 422:
    print("android repo already exists")
else:
    sys.exit("create android repo failed: %d %s" % (r.status_code, r.text[:300]))


def put_file(path, data, message):
    r = call("GET", API_AND + "/contents/" + path)
    sha = r.json().get("sha") if r.status_code == 200 else None
    payload = {"message": message, "content": base64.b64encode(data).decode()}
    if sha:
        payload["sha"] = sha
    r = call("PUT", API_AND + "/contents/" + path, json=payload)
    if r.status_code not in (200, 201):
        sys.exit("put %s failed: %d %s" % (path, r.status_code, r.text[:200]))
    print("  +", path, len(data), "bytes")


for src, dst in NATIVE_FILES:
    data = open(os.path.join(W, src), "rb").read()
    put_file(dst, data, "Wortkarten %s：%s" % (TAG, dst))

print("android release:")
_and_assets = [(os.path.join(W, "Wortkarten-1.6.2.apk"), "Wortkarten-1.6.2.apk", "application/vnd.android.package-archive")]
if os.path.exists(os.path.join(W, "Wortkarten-1.6.2-webview.apk")):
    _and_assets.append((os.path.join(W, "Wortkarten-1.6.2-webview.apk"), "Wortkarten-1.6.2-webview.apk", "application/vnd.android.package-archive"))
release(API_AND, _and_assets)

print("DONE")
print("  https://github.com/%s/%s" % (OWNER, WEB))
print("  https://github.com/%s/%s" % (OWNER, AND))

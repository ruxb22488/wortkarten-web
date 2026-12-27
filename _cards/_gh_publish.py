# -*- coding: utf-8 -*-
r"""Wortkarten 发布脚本：推指定文件到 main → 建 Release → 上传 APK。

用法:
  python _cards/_gh_publish.py --version v5.1 --apk Wortkarten-5.0.apk --asset Wortkarten-5.1.apk
  python _cards/_gh_publish.py --dry            # 只列要推的文件和大小

环境: token 在 %USERPROFILE%\.gh_wortkarten_token；仓库 ruxb22488/deutsch-wortkarten。
"""
import os, sys, io, json, base64, hashlib, time, argparse
import requests

W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPO = "ruxb22488/deutsch-wortkarten"
API = "https://api.github.com/repos/" + REPO

FILES = [
    "deutsch-wortkarten.html",
    "README.md",
    "HANDOFF-Wortkarten.md",
    "CHANGELOG.md",
    "_cards/src/views.js",
    "_cards/src/style.css",
    "_cards/test/ui.test.cjs",
    "_cards/_gh_feedback.py",
    "_cards/_gh_publish.py",
    "_cards/_gh_daily.py",
    "_cards/_gh_publish_two.py",
    "_cards/README_web.md",
    "_cards/README_android.md",
    "_cards/build_native_data.py",
    "_cards/build_data.py",
    "_cards/build_conj.py",
    "_cards/data/CONJ.json",
    "_build/build_wk_native.ps1",
    "_build/strip_enclosing.py",
    "_build/wk_native/AndroidManifest.xml",
    "_build/wk_native/java/com/dsh/wortkarten/Data.java",
    "_build/wk_native/java/com/dsh/wortkarten/Speaker.java",
    "_build/wk_native/java/com/dsh/wortkarten/MainActivity.java",
    "_build/wk_native/java/com/dsh/wortkarten/ReaderActivity.java",
    "_build/wk_native/java/com/dsh/wortkarten/ImageActivity.java",
    "_build/wk_native/java/com/dsh/wortkarten/StudyActivity.java",
    "_build/wk_native/java/com/dsh/wortkarten/Sync.java",
]

ap = argparse.ArgumentParser()
ap.add_argument("--version", default="v1.4.1")
ap.add_argument("--apk", default="Wortkarten-1.4.1.apk")
ap.add_argument("--asset", default="")
ap.add_argument("--html", default="", help="同时上传的 HTML 版（Release asset 名）")
ap.add_argument("--apk2", default="", help="同时上传的第二个 APK（WebView 壳版）")
ap.add_argument("--msg", default="", help="commit message")
ap.add_argument("--dry", action="store_true")
a = ap.parse_args()
asset_name = a.asset or ("Wortkarten-" + a.version.lstrip("v") + ".apk")

tok = open(os.path.join(os.path.expanduser("~"), ".gh_wortkarten_token")).read().strip()
S = requests.Session()
S.headers.update({"Authorization": "token " + tok, "User-Agent": "wortkarten-bot",
                  "Accept": "application/vnd.github+json"})


def blob_sha(data):
    return hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest()


files = [(f, os.path.join(W, f.replace("/", os.sep))) for f in FILES]
for f, p in files:
    print("%-34s %10.2f MB" % (f, os.path.getsize(p) / 1048576))
if a.dry:
    sys.exit(0)


def get(url):
    r = S.get(url, timeout=60)
    r.raise_for_status()
    return r.json()


# 1) blobs（限速 0.85s；内容未变的跳过：和远端 tree 对比）
parent = get(API + "/git/ref/heads/main")["object"]["sha"]
base_tree_sha = get(API + "/git/commits/" + parent)["tree"]["sha"]
remote = {t["path"]: t["sha"] for t in get(API + "/git/trees/" + base_tree_sha + "?recursive=1")["tree"]}

entries = []
last = 0.0
for f, p in files:
    data = open(p, "rb").read()
    sha = blob_sha(data)
    if remote.get(f) == sha:
        print("  =", f, "(unchanged)")
        entries.append({"path": f, "mode": "100644", "type": "blob", "sha": sha})
        continue
    for attempt in range(8):
        wait = last + 0.85 - time.time()
        if wait > 0:
            time.sleep(wait)
        last = time.time()
        r = S.post(API + "/git/blobs", data=json.dumps({"content": base64.b64encode(data).decode(), "encoding": "base64"}), timeout=180)
        if r.status_code == 201:
            break
        if r.status_code == 403:
            print("  403 -> sleep 60s"); time.sleep(60); continue
        print("  blob fail", f, r.status_code, r.text[:120]); time.sleep(5)
    else:
        sys.exit("blob failed: " + f)
    print("  +", f, r.json()["sha"][:10])
    entries.append({"path": f, "mode": "100644", "type": "blob", "sha": r.json()["sha"]})

# 2) tree / commit / ref
tree = None
for attempt in range(5):
    r = S.post(API + "/git/trees", data=json.dumps({"tree": entries, "base_tree": base_tree_sha}), timeout=300)
    print("tree", r.status_code)
    if r.status_code == 201:
        tree = r.json()["sha"]; break
    time.sleep(10)
if not tree:
    sys.exit("tree failed")

msg = a.msg or ("Wortkarten %s 更新" % a.version)
r = S.post(API + "/git/commits", data=json.dumps({"message": msg, "tree": tree, "parents": [parent]}), timeout=120)
print("commit", r.status_code, r.text[:120])
commit_sha = r.json()["sha"]
r = S.patch(API + "/git/refs/heads/main", data=json.dumps({"sha": commit_sha, "force": False}), timeout=120)
print("ref", r.status_code, r.text[:120])

# 3) Release body：取 CHANGELOG 里对应版本那一节
cl = io.open(os.path.join(W, "CHANGELOG.md"), encoding="utf-8").read()
body = cl.split("## " + a.version, 1)[1] if ("## " + a.version) in cl else cl
body = body.split("\n## ")[0]
body = ("## " + a.version + body).strip()

r = S.post(API + "/releases", data=json.dumps({
    "tag_name": a.version, "name": "Wortkarten " + a.version.lstrip("v"), "body": body,
    "draft": False, "prerelease": False}), timeout=60)
print("release", r.status_code, r.text[:160])
if r.status_code == 201:
    rel = r.json()
elif r.status_code == 422:
    rel = get(API + "/releases/tags/" + a.version)
    print("release already exists, reuse", rel.get("html_url"))
else:
    sys.exit("release failed: %d %s" % (r.status_code, r.text[:200]))
upload_url = rel["upload_url"].split("{")[0]


def upload(path, name, ctype):
    # 同名 asset 已存在就先删掉再传（重跑幂等）
    for asset in rel.get("assets", []):
        if asset.get("name") == name:
            S.delete(API + "/releases/assets/%d" % asset["id"])
            print("removed old asset", name)
    size = os.path.getsize(path)
    print("uploading", os.path.basename(path), "as", name, size, "bytes", flush=True)
    t0 = time.time()
    with open(path, "rb") as fh:
        hh = dict(S.headers)
        hh["Content-Type"] = ctype
        hh["Content-Length"] = str(size)
        r2 = S.post(upload_url + "?name=" + name, headers=hh, data=fh, timeout=7200)
    print("asset", r2.status_code, r2.text[:160], "%.0fs" % (time.time() - t0))
    if r2.status_code == 201:
        print("URL", r2.json()["browser_download_url"])
    else:
        sys.exit("asset upload failed: " + name)


upload(os.path.join(W, a.apk), asset_name, "application/vnd.android.package-archive")
if a.html:
    upload(os.path.join(W, "deutsch-wortkarten.html"), a.html, "text/html; charset=utf-8")
if a.apk2:
    upload(os.path.join(W, a.apk2), os.path.basename(a.apk2), "application/vnd.android.package-archive")
print("DONE commit", commit_sha)

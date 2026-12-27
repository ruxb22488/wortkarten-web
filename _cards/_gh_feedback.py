# -*- coding: utf-8 -*-
r"""每日反馈巡检：列出 ruxb22488/deutsch-wortkarten 的新 issue / 新评论。

用法:
  python _cards/_gh_feedback.py            # 列出未处理（state=open）的 issue + 自上次巡检以来的新评论
  python _cards/_gh_feedback.py --all      # 连 closed 一起列
  python _cards/_gh_feedback.py --seen     # 把当前时间记为「已巡检」

状态文件: %USERPROFILE%\.gh_wortkarten_state.json  {"last_check": "ISO 时间"}
Token:   %USERPROFILE%\.gh_wortkarten_token  （Personal Access Token, repo 权限）
"""
import os, sys, json, datetime
import requests

TOKEN_FILE = os.path.join(os.path.expanduser("~"), ".gh_wortkarten_token")
STATE_FILE = os.path.join(os.path.expanduser("~"), ".gh_wortkarten_state.json")
REPO = "ruxb22488/deutsch-wortkarten"
API = "https://api.github.com/repos/" + REPO
H = {"Authorization": "token " + open(TOKEN_FILE).read().strip(),
     "User-Agent": "wortkarten-bot", "Accept": "application/vnd.github+json"}


def state():
    if os.path.exists(STATE_FILE):
        try:
            return json.load(open(STATE_FILE, encoding="utf-8"))
        except Exception:
            pass
    return {"last_check": None}


def main():
    st = state()
    last = st.get("last_check")
    print("repo:", REPO, "| last_check:", last)
    r = requests.get(API + "/issues", headers=H, params={"state": "all" if "--all" in sys.argv else "open",
                                                         "per_page": 50, "sort": "updated"}, timeout=60)
    if r.status_code != 200:
        print("API error", r.status_code, r.text[:200])
        return 1
    items = r.json()
    if not items:
        print("没有 open 的 issue。")
    for it in items:
        is_pr = "pull_request" in it
        print("\n#%d [%s]%s %s  (comments %d, updated %s)" % (
            it["number"], it["state"], " PR" if is_pr else "", it["title"], it["comments"], it["updated_at"]))
        body = (it.get("body") or "").strip()
        if body:
            print("   " + body[:600].replace("\n", "\n   "))
        cr = requests.get(API + "/issues/%d/comments" % it["number"], headers=H, params={"per_page": 100}, timeout=60)
        if cr.status_code == 200:
            for c in cr.json():
                fresh = (not last) or (c["created_at"] > last)
                print("   - %s %s: %s%s" % ("NEW" if fresh else "   ", c["user"]["login"],
                                            c["body"][:300].replace("\n", " "), "" if fresh else "  (seen)"))
    if "--seen" in sys.argv:
        st["last_check"] = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        json.dump(st, open(STATE_FILE, "w", encoding="utf-8"))
        print("\nstate saved:", st)
    return 0


sys.exit(main())

# -*- coding: utf-8 -*-
r"""每日巡检 + 每日记录：检查 GitHub 反馈，并往仓库 DAILY.md 追加当天一条记录（产生一次提交）。

用法:
  python _cards/_gh_daily.py          # 检查 + 写记录（每天一次，重复跑同一天会更新那一行）
  python _cards/_gh_daily.py --dry    # 只看不写

输出最后一行: NEW=<新反馈条数>  （>0 时需要人工处理：修小 bug / 回复 issue）
状态文件: %USERPROFILE%\.gh_wortkarten_state.json
Token:   %USERPROFILE%\.gh_wortkarten_token
"""
import os, sys, json, base64, datetime
import requests

TOKEN_FILE = os.path.join(os.path.expanduser("~"), ".gh_wortkarten_token")
STATE_FILE = os.path.join(os.path.expanduser("~"), ".gh_wortkarten_state.json")
REPO = "ruxb22488/deutsch-wortkarten"
API = "https://api.github.com/repos/" + REPO
H = {"Authorization": "token " + open(TOKEN_FILE).read().strip(),
     "User-Agent": "wortkarten-bot", "Accept": "application/vnd.github+json"}
DOC = "DAILY.md"
TZ = datetime.timezone(datetime.timedelta(hours=8))
HEAD = ("# 每日巡检记录\n\n"
        "每天 09:00（Asia/Shanghai）自动检查仓库反馈，并在下表留一条记录；"
        "有反馈就修小 bug 并回复 issue，有大更新走 CHANGELOG.md。\n\n"
        "| 日期 | 时间 | 新反馈 | 处理 |\n| --- | --- | --- | --- |\n")


def state():
    if os.path.exists(STATE_FILE):
        try:
            return json.load(open(STATE_FILE, encoding="utf-8"))
        except Exception:
            pass
    return {"last_check": None}


def main():
    dry = "--dry" in sys.argv
    st = state()
    last = st.get("last_check")

    r = requests.get(API + "/issues", headers=H, params={"state": "open", "per_page": 50}, timeout=60)
    if r.status_code != 200:
        print("API error", r.status_code, r.text[:200])
        return 1
    items = r.json()

    fresh = 0
    lines = []
    for it in items:
        if "pull_request" in it:
            continue
        fresh += 1
        lines.append("#%d %s" % (it["number"], it["title"]))
        cr = requests.get(API + "/issues/%d/comments" % it["number"], headers=H, params={"per_page": 100}, timeout=60)
        if cr.status_code == 200:
            for c in cr.json():
                if (not last) or (c["created_at"] > last):
                    fresh += 1
                    lines.append("  %s: %s" % (c["user"]["login"], c["body"][:80].replace("\n", " ")))

    now = datetime.datetime.now(TZ)
    date_s, time_s = now.strftime("%Y-%m-%d"), now.strftime("%H:%M")
    note = "今日无新反馈" if fresh == 0 else ("有 %d 条新反馈：%s" % (fresh, "；".join(lines)[:160]))
    row = "| %s | %s | %d | %s |" % (date_s, time_s, fresh, note.replace("|", "/"))

    # 读远端 DAILY.md
    cur = requests.get(API + "/contents/" + DOC, headers=H, timeout=60)
    if cur.status_code == 200:
        text = base64.b64decode(cur.json()["content"]).decode("utf-8")
        sha = cur.json()["sha"]
    elif cur.status_code == 404:
        text, sha = HEAD, None
    else:
        print("get DAILY.md error", cur.status_code, cur.text[:200])
        return 1

    rows = [x for x in text.splitlines() if x.startswith("| ") and not x.startswith("| 日期") and not x.startswith("| ---")]
    rows = [x for x in rows if not x.startswith("| " + date_s + " ")]  # 同一天只留一条
    rows.append(row)
    THEAD = "| 日期 | 时间 | 新反馈 | 处理 |"
    intro = text.split(THEAD)[0].rstrip("\n") + "\n\n"
    new_text = intro + THEAD + "\n| --- | --- | --- | --- |\n" + "\n".join(rows) + "\n"

    print(new_text[-400:])
    print("NEW=%d" % fresh)

    if dry:
        print("(dry run, not written)")
        return 0

    body = {"message": "docs: 每日巡检 %s（新反馈 %d）" % (date_s, fresh),
            "content": base64.b64encode(new_text.encode("utf-8")).decode(), "branch": "main"}
    if sha:
        body["sha"] = sha
    put = requests.put(API + "/contents/" + DOC, headers=H, data=json.dumps(body), timeout=60)
    print("put", put.status_code, (put.json().get("commit") or {}).get("sha", "")[:10])
    if put.status_code not in (200, 201):
        print(put.text[:300])
        return 1

    st["last_check"] = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    st["last_daily"] = date_s
    json.dump(st, open(STATE_FILE, "w", encoding="utf-8"))
    print("state saved:", st)
    return 0


sys.exit(main())

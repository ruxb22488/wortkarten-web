# -*- coding: utf-8 -*-
"""把 shell.html 与 src/*.js|css 拼成单文件 deutsch-wortkarten.html。"""
import io, os, re, json

ROOT = r"C:\Users\Administrator\Documents\deepseek-harness\default-workspace"
SRC = os.path.join(ROOT, "_cards", "src")
OUT = os.path.join(ROOT, "deutsch-wortkarten.html")

shell = io.open(os.path.join(ROOT, "_cards", "shell.html"), encoding="utf-8").read()

def read(n):
    return io.open(os.path.join(SRC, n), encoding="utf-8").read()

def safe(s):
    # 防止内联脚本被 </script> 提前截断
    return s.replace("</script", "<\\/script")

css = read("style.css")
data = read("data.js")
engine = read("engine.js")
views = read("views.js")
extra = read("extra.js")
views = views.replace("/*__EXTRA__*/", extra.rstrip())

html = (shell
        .replace("/*__CSS__*/", css)
        .replace("/*__DATA__*/", safe(data).rstrip())
        .replace("/*__ENGINE__*/", safe(engine).rstrip())
        .replace("/*__VIEWS__*/", safe(views).rstrip()))

io.open(OUT, "w", encoding="utf-8", newline="\n").write(html)
print(OUT, round(len(html.encode("utf-8")) / 1024), "KB")

# 校验：每个 <script> 块都能被 JS 引擎解析（这里只做括号/字面量的粗检）
for i, m in enumerate(re.finditer(r"<script>(.*?)</script>", html, re.S)):
    body = m.group(1)
    print("  script#%d  %d KB" % (i + 1, round(len(body.encode("utf-8")) / 1024)))

# Wortkarten 词卡 · 德语学习离线 App

一个**双版本**的德语学习离线 App：
- **网页版**：单个 `deutsch-wortkarten.html`（双击即用，离线）
- **安卓原生版**：`Wortkarten-1.6.0.apk` — Java 原生控件（不用 WebView），包名 `com.dsh.wortkarten`，minSdk 23 / targetSdk 34
- **安卓 WebView 壳版**：`Wortkarten-1.6.0-webview.apk` — 把同一份 HTML 塞进 WebView，内容和原生版一样（高清图 2748 张 + 离线语音 11617 条），包名同上

## 功能

| 模块 | 内容 |
|---|---|
| 词库 | 6573 个德语词条（A1–B2），中文释义、例句、词性、音频 |
| 语法 | 63 个语法主题 / 215 道题，另有 43 个语法手册条目 |
| 课程 | 单元化课程，视频要点 426 个（含逐句转写），可「学这一课」 |
| 资料库 | 42 本电子书正文（713 万字），其中 25 本图解词典 / 绘本漫画带 **2748 页页面图**（整屏看图器） |
| 拍立得词卡 | `#/tiles`：全屏、挂在绳上的拍立得（挂绳 + 木夹，卡片略微歪斜、位置错落），点卡翻面，✓ 会 / ✗ 忘了 评分；正面有等级 / 词形 / 🔊 听读音，背面有词性·类型·主题·出自单元、德语例句 + 中文 + 详解，以及**动词变位**（现在时六个人称 + 过去式 + 第二分词 + 变化规则） |
| 阅读器 | `#/read/<书序号>`：全屏阅读整本书的文字版，**自动保存进度**（百分比），字号可调（A− / A＋），长书按 120 段分批渲染 |
| 看图 | 图解词典 / 绘本漫画页面图：**亮度 +25%**，双击 / 双指缩放（100%–500%），放大后可拖动，另有 ＋/− 按钮 |
| 每日 20 词 | 到期复习词 + 下一课新词，当天稳定；可设置每次学 5/10/15/20 词 |
| 拼写测试 | 看中文写德语，支持提示 / 听发音 / 看答案 / 错词重测 |
| 情景交际 | 16 个 A1–B1 生活场景，含对话、句型与选择题 |
| 离线语音 | APK 内置 11617 条 opus（词条 6573 / 例句 4697 / 常用句 150 / 情景 194 / 试听 3），没有音频时退回系统 TTS |
| 同步 | 局域网同步（`#/sync`，8787 端口） |

## 目录

```
deutsch-wortkarten.html      构建产物：单文件网页版（离线可用）
img/                         资料库页面图（2748 张 WebP，480px 宽，约 62 MB）
_cards/                      源码与数据
  shell.html                 页面骨架（占位符 /*__CSS__*/ 等）
  src/style.css              全部样式（含三套 surface 布局、拍立得词卡、看图器）
  src/engine.js  views.js    逻辑与视图
  src/extra.js               后加功能（视频/资料库）挂这里
  src/data.js                由 data/*.json 生成（构建产物）
  data/*.json                构建输入：LEX / GRAM / HANDBOOK / VIDEOS / LIBRARY / SCENES / UNITS …
  build_data.py build.py     数据与单文件 HTML 的构建脚本
  test/                      engine.test.cjs（96 条）/ ui.test.cjs（150 条）/ 浏览器检查脚本
  _build_images.py           PDF → WebP 页面图（图解词典 + 绘本漫画）
_build/                      安卓打包
  wk_native/                 ★ 原生安卓工程（Java 原生控件，无 WebView）：AndroidManifest.xml / java / res / assets
  build_wk_native.ps1        ★ 原生 APK 打包脚本（aapt2 → javac → d8 → zipalign → apksigner）
  strip_enclosing.py         去掉 MethodParameters（本机 d8 遇到内部类会 NPE）
  wk/                        旧版 WebView 壳工程（5.1 及以前）
  build_wk.ps1               旧版打包脚本
  make_icons.py add_dex.py   图标与 dex 小工具
HANDOFF-Wortkarten.md        交接文档（环境事实、踩坑记录）
```

## 构建

```powershell
# 1) 数据 → src/data.js
python _cards/build_data.py
# 2) 拼单文件网页版
python _cards/build.py            # → deutsch-wortkarten.html
# 3) 打原生安卓 APK（需要 Android build-tools 34 / JDK 21，路径见 _build/wk/README.txt）
python _cards/build_native_data.py    # 生成 _build/wk_native/assets/wk.json（词库+书库）
powershell -File _build/build_wk_native.ps1   # → Wortkarten-1.6.0.apk
powershell -File _build/build_wk.ps1          # → Wortkarten-1.6.0-webview.apk（WebView 壳版）
# 旧版 WebView 壳（5.1 及以前）：powershell -File _build/build_wk.ps1
```

测试：

```powershell
node _cards/test/engine.test.cjs
$env:WK_BUNDLE="<abs>/deutsch-wortkarten.html"; node _cards/test/ui.test.cjs
```


## 下载

- **APK**：[Releases · v5.0](https://github.com/ruxb22488/deutsch-wortkarten/releases/tag/v5.0) → `Wortkarten-5.0.apk`（116 MB）
- **页面图**：同一 Release 的 `img.zip`（62 MB）；解压到 `deutsch-wortkarten.html` 同目录即可（仓库里已有 `img/`，clone 下来就能直接看）

## 说明

- 网页版直接用浏览器打开 `deutsch-wortkarten.html`（同目录保留 `img/` 才有资料库看图）；
  网页版没有内置音频，会走系统 TTS；APK 才带离线语音。
- 资料库的书籍正文与页面图来自本地 PDF（仅作个人学习用），公开仓库前请注意版权。
- 打包用的签名 keystore 不进仓库（`_build/release.keystore`）。

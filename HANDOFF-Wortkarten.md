# Wortkarten 词卡 · 交接摘要（新对话开场用）

> 生成于 2026-12-23，2026-12-24 更新。**全量审计 PASS**（`_cards/_audit.py`）：产物在盘、数字全部重新数过、html 可由 src 逐字节复现、
> 构建链幂等（重跑 build_data.py + build.py 哈希不变）、APK 内 `assets/index.html` == 当前 html + 注入的音频前缀、
> `apksigner verify` 的 v1+v2+v3 全 true、engine 96 / ui 150 全绿、newroutes / cover 浏览器检查 OK。
> 新会话把本文整段贴进去即可，不需要再翻上一轮的对话。

---

## 0. 一句话说清这是什么

单文件离线德语学习网页 + Android APK。词库 6573 词（A1–B2，词义选择 / 光点 / 间隔复习）、课程主题、每日固定 20 词、
拼写测试、16 个情景交际、语法卡、统计、局域网同步、内置离线语音 11617 条（11423 条词/例句/常用句/试听 + 194 条情景台词），
另有 426 个课程视频的中文要点与逐句转写、42 本可读正文的电子书资料库（其中 32 本为 OCR 文字）。
响应式布局三套：📱 手机 / ⌚ 三星圆表 / Z Flip5 外屏（`html[data-surface]` 自动识别）。

## 1. 位置与产物（工作目录）

`C:\Users\Administrator\Documents\deepseek-harness\default-workspace`

| 文件 | 大小 | 说明 |
|---|---|---|
| `deutsch-wortkarten.html` | 17,632,332 B（≈16.8 MiB） | 单文件网页版，浏览器直接打开即可用 |
| `Wortkarten-5.0.apk` | 121,906,281 B（≈116.3 MiB） | 安卓包 `com.dsh.wortkarten`，minSdk 23 / targetSdk 34，v1+v2+v3 签名；含 2748 张页面图（61.7 MB） |
| `_build/wk/README.txt` | 6 KB | 打包/语音/桥/坑的完整说明（**权威文档，改前先读**） |
| `_cards/data/*.json` | 15 个 | 构建输入（LIBRARY 8.6 MB、VIDEOS 7.7 MB、LEX 1.4 MB…） |
| `_cards/src/*` | 5 个 | style.css / data.js / engine.js / views.js / extra.js（`shell.html` 在 `_cards/` 根，不在 src） |

旧的 `Deutsch-A1-B2.apk`（653 KB）是上一代包，包名不同，可与之并存，不再维护。

**APK 内容实测**（2026-12-24）：`assets/index.html` == 当前 `deutsch-wortkarten.html` + 51 字符的
`<script>window.__WK_AUDIO_BASE__="audio/";</script>` 注入（去 tag 后逐字符相等）；包内 11617 个 opus
（w 6573 / e 4697 / p 150 / s 194 / x 3）与 assets 目录一致；`classes.dex` 在；`apksigner verify` →
v1 true / v2 true / v3 true（v3.1、v4 无，不需要）；证书 CN=Deutsch A1-B2，RSA 2048；
`aapt2 dump badging` → package `com.dsh.wortkarten` versionName 5.0 versionCode 2，sdk 23 / target 34，label「Wortkarten 词卡」。

## 2. 代码结构：改功能改哪个文件

- `_cards/shell.html` —— 页面骨架（`/*__CSS__*/` 等占位符）
- `_cards/src/style.css` —— 全部样式（含三套 surface 布局与 `#/tiles` 拍立得词卡）
- `_cards/src/data.js` —— **构建生成的，别手改**（16.6 MB，全部词/课/语法/情景/视频/书目数据）
- `_cards/src/engine.js` —— 学习引擎：光点、间隔复习、每日 20 词、统计口径
- `_cards/src/views.js` —— 路由与各页面渲染（`/*__EXTRA__*/` 处拼入 extra.js）
- `_cards/src/extra.js` —— 后加功能（视频/资料库等）挂在这里，拼进 views
- `_cards/build_data.py` —— JSON → `src/data.js`
- `_cards/build.py` —— `shell.html` + 上述 5 个源文件 → 单文件 `deutsch-wortkarten.html`
- `_build/build_wk.ps1` —— 复制 html 进 assets（注入 `__WK_AUDIO_BASE__`）→ 复制 `_build\tts\audio` → assets\audio → aapt2 → javac → d8 → zipalign → apksigner

## 3. 路由地图（已在源码里核对过）

`#/today` 今日 20 词 · `#/study` 学习/复习 · `#/spell` 拼写测试 · `#/scenes` 16 个情景交际 ·
`#/grammar` 语法卡 · `#/stats` 统计 · `#/videos` 视频要点 · `#/video/<idx>` 单视频详情 ·
`#/library` 资料库 · `#/libimg/<书序号>` 资料库看图（整屏翻页） · `#/tiles` 拍立得词卡（全屏 · 浅色 · 上下自由滑动） · `#/sync` 局域网同步。
「错词重测 / 设置」是页面内的面板，不是独立路由。

## 4. 数据链路（来源 → 中间 → 产物）

**视频（426 个，98 小时）**
`E:\德语\*.mp4` → `_video_inventory.py` → `_video_inventory.json` →
`_asr_worker.py`（faster-whisper small / CPU int8 / VAD / language=zh）→ `_asr/<索引>.json` →
`_asr/_summ_*.json`（46 个文件，LLM 写的中文要点 + 德语词，426 个全覆盖）→
`_mk_videos.py` → `data/VIDEOS.json`。

实测数字：426 条、等级 A1 90 / A2 82 / B1 60 / B2.1 99 / B2.2 95、387 条能对上词库课程单元 `un`、
转写正文 1,780,581 字、**151,742 个带时间戳片段**。
⚠️ 旧摘要里的「4.3 万句」复现不出来（VAD 切得很碎，平均 11.7 字/片段；按标点重切是 151,891 句）。别引用 4.3 万。

要点与德语词（审计实测，别想当然）：`kp` 3–5 条，分布 5 条 408 个 / 4 条 17 个 / 3 条 1 个（i=172）；
`gw` **有 7 个视频是空数组**（i = 6, 87, 154, 172, 329, 333, 334），不是 426 个都有德语词。
2026-12-24 又修了「德语被写成英语」的摘要错误（见第 8 节第 12 条）：`_fix_videos_en.py` 改 gw 15 条 / kp 4 条 / sg 87 句。

**单位**：`du` 是**分钟**（合计 5854.9 分钟 = 97.58 小时），`sg` 的时间戳是**秒**（`[起, 止]` 秒）。
逐条校验过：时间戳单调不重叠、不早于 0；末句 ≤ du×60 加 3.5 秒舍入容差（`du` 只保留 0.1 分钟 → ±3 秒），
仅 i=271 超 3.1 秒，属舍入，不是缺陷。

`VIDEOS.json` 每条字段：`i` 索引 `lv` 等级 `cr` 课程 `ls` 课次 `ti` 标题 `du` 时长(分钟) `un`+`ut`+`uz` 对应单元
`kp` 要点 `gw` 德语词 `sc` 分类 `sg` 逐句 `[起秒, 止秒, 文字]` `rel` 相对路径。

**词 → 单元**：6573 词里有 **762 个**挂了具体单元号（`A1-1` … `B2-x`，共 50 个单元），
其余 5811 个的单元字段是等级标签 `X-A1` / `X-A2` / `X-B1` / `X-B2`（不在任何课程单元里，属课外词）。
`data.js` 的 meta：words 6573 / units 50 / topics 63 / questions 215。
等级分布（`lvlOfWord` 口径）：A1 1092 / A2 1114 / B1 1302 / B2 3065。

**词库 6573 条**（LEX.json，11 字段 `[de, 变位/复数, zh, ex_de, ex_zh, unit, theme, emoji, note, pos, kind]`）。
2026-12-24 复审时：删了 93 个「复数/变位形单独成条」的重复词条、修了词性/主题/中文释义（去掉【N.】标记、
`pl.XXX`、英文尾巴、交叉引用），补了 251 个缺失的基础词/语言名/职业（`_add_lex.py` 两批 232 + `_newlex4.py` 19）+ 63 个从书里抽的新词（`_newlex5.py`）+ 36 个从 OCR 教材抽的新词（`_newlex6.py`），
共新增 350 条（6316 − 93 + 350 = 6573）；词条里 **1876 条没有例句**（历史遗留，已接受）。

**语法**：`GRAM.json`（60 张卡）+ `GRAM_EXTRA.json`（45 张，含 12 个新专题 / 36 道新题）→ 63 个专题 / 215 道题，
有题专题 58/63，未映射单元语法点 0。`HANDBOOK.json` 43 个专题（A1 11 / A2 10 / B1 11 / B2 11），
2026-12-24 审校修了 6 处错误（复数第三格冠词 den、-ent 后缀、命令式礼貌变体措辞、反身代词位置、hätte+双不定式、deshalb 归到「结果」）。

**内置语音索引**（`assets/audio/<子目录>/<索引>.opus`）：
`w` 6573 个 = LEX 全部词（下标 0..6572 连续）；`e` 4697 个 = **有例句的词在 LEX 里的下标**（不是 0..4696，中间有洞）；
`p` 150 常用句、`s` 194 情景台词/句型、`x` 3 试听。抽查 400+ 个文件均以 `OggS` 头开始、无 0 字节文件。
（1876 个词没有例句，所以没有 e 音频，正常。）
⚠️ **删/加词会挪动下标**：2026-12-24 删 93 条后，旧的 w/e 音频全部按词条文本重映射了一遍
（`_cards/_audio_remap.py`，输出到 `_build/tts/audio_new` 再替换 `_build/tts/audio`；旧目录备份在 `_build/tts/audio_prev`）。
重映射用「精确 → 小写 → 去冠词 → 前缀近似」四级匹配；**前缀近似对新词有误伤**（如 `der Mann` 撞上 `man`），
当时 91 个新词被错配，已删掉重新合成（`_build/tts/fix_words.tsv`）。以后再加词：直接给新下标生成音频，别碰旧文件。

**资料库（2026-12-24 全量入库后）**
`E:\BaiduNetdiskDownload` + `E:\德语` 的 PDF → `_pdf_textvol.py` → `_pdf_textvol.json`（83 个 PDF）→
`_mk_library.py` → `data/LIBRARY.json`：**42 本书、`handouts` 为空数组**（讲义 40 份已从库里移除，源文件仍在 `E:\德语\新东方名师精讲-欧标{A1,A2,B1}-PDF讲义`）。
- 43 个非讲义 PDF 里 `1_Mein erstes Bildwörterbuch` 有两份副本（`1_` 与 `1_1_` 前缀），正文 md5 相同 → 只留一本，所以是 **42 本**（不是 43）。
- 32 本原来没有文字层/文字层是乱码的书，用 OCR 文字入库，`LIBRARY.json` 里带 `"ocr": true` 标记（App 资料库页有「OCR 文字」徽标）。
- 全库正文 **7,137,376 字**（之前 1,511,369 字）；单本最长 Duden 通识 53 万字；无 4 万字符上限。
- 过滤规则（`looks_like_text()`）：正文 <200 字、乱码（非常规字符 >5%）、整页水印 URL（>10 个 http）、扫描件文件名列表（>20 个 ScanImage）→ 先判「没文字层」，再拿 OCR 文本顶上；OCR 文本 <200 字才真的不入库。
- **页面图**：图解词典 6 本 + 绘本漫画 19 本共 25 本、2748 页 → `_build_images.py` → `assets/img/lib/<书序号>/<页>.webp`（480px/q45，61.7 MB），
  LIBRARY.json 每本多一个 `img: 页数`。资料库页每本多一张缩略图 + 「🖼 看图」按钮 → `#/libimg/<bi>` 整屏翻页查看器。详见第 8 节第 13 条。

**OCR 流水线（2026-12-24，33 本 5988 页，约 2 小时）**
1. `_cards/_ocr_all.py 22` → `_cards/_ocr/NN.json`（NN = 书序号，`{"f": 原文件名, "pages": N, "text": [每页文本…]}`）。
   pypdfium2 渲染 200 dpi → PIL → numpy BGR → RapidOCR（`RapidOCR(intra_op_num_threads=1, inter_op_num_threads=1)`），22 进程并行，约 1.5 s/页；支持断点续跑（已有 NN.json 跳过）。
2. `_cards/_mk_dict.py` → `_cards/_ocr/_dict.json`（48257 词：LEX + LIBRARY 正文 + SCENES/GRAM/HANDBOOK/VIDEOS + OCR 原文；OCR 独有 9995 词）。
3. `_cards/_ocr_fix.py [NN …]` → `_cards/_ocr/fixed/NN.json`：把 OCR 丢空格的长串用词典做 DP 分词、修 umlaut/ß 误识（`fur`→`für`、`B`→`ß` 等）。
4. `_cards/_mk_library.py` 读 `_ocr/fixed/*.json`，`looks_like_text` 不过的用 OCR 文本，`"ocr": true`。

OCR 文本质量：中文很好；德语**词间空格经常丢**、变音符号/ß 常错（`uber`/`horen`/`ubungen`/`strabe`），修复脚本能救回一部分，
但**不能当权威德语原文引用**；用来搜中文、找主题、做阅读材料没问题。

**已删除**（正文都已进 VIDEOS.json，重跑才需要）：whisper 模型 `_cards/_wmodels/small`（483 MB）、426 个转写 JSON、各临时脚本。

## 5. 构建（三步，顺序不能换）

```powershell
cd C:\Users\Administrator\Documents\deepseek-harness\default-workspace
$env:PYTHONIOENCODING='utf-8'
python _cards\build_data.py      # JSON → _cards/src/data.js
python _cards\build.py           # → deutsch-wortkarten.html
powershell -NoProfile -ExecutionPolicy Bypass -File _build\build_wk.ps1   # → Wortkarten-5.0.apk
```

`build_wk.ps1` 最后 apksigner 那行会显示 `[exit code: 1]`，**属正常**（签名实际成功，看 apk 是否刷新即可）。
JDK `C:\Program Files\Java\jdk-21.0.10`；签名 `_build/release.keystore`，alias `deutsch`，口令 `deutsch2026`。

改了词库/资料库后**必须重跑 build_data.py**（meta 里的 words/topics/questions 与 data.js 才会同步）；
`_cards/test/engine.test.cjs`、`ui.test.cjs` 里有硬编码计数（6573 / 762 / 692 / 1302），改词库后要一起改。

## 6. 测试（刚跑过：96 / 150 全绿）

```powershell
cd _cards\test
node engine.test.cjs                    # 引擎/数据一致性，96 项
$env:WK_BUNDLE="$PWD\..\..\deutsch-wortkarten.html"
node ui.test.cjs                        # 无头渲染各页面，147 项
```

`ui.test.cjs` 里「磁贴」那几条现在按拍立得版断言（`po-photo`/`po-caption`/`#tilesFeed`/`#tilesStat`）。

浏览器端另有 `browser.check.mjs` / `newroutes.check.mjs` / `flows.check.mjs` / `cover.check.mjs`，
需要 `localhost:8099` 静态服务器 + 无头 Edge 远程调试 `9333`（`_cards/test/_browser.json` 里存着调试口信息）。

## 7. 环境事实（照抄，别猜）

- python：`C:\Users\Administrator\.dsh\dsh-runtimes\dsh-next-primary-runtime\dependencies\python\python.exe`（3.12.14）
- node：`...\dependencies\node\bin\node.exe`
- 每个新 shell 先 `$env:PYTHONIOENCODING='utf-8'`
- **中文别塞进 `python -c`**，写成临时 `.py` 再跑（控制台会吞字/报编码错）
- 本模型 **看不了图片**（`read_image` 不可用）；要判断视觉结果只能靠 DOM 断言、像素量测或让用户确认
- GPU whisper 缺 cublas，只能 CPU；重跑全部转写约 3 小时（从 hf-mirror 下 `Systran/faster-whisper-small` 到 `_cards/_wmodels/small`，再并行启 6 个 `_asr_worker.py 0…5`）
- OCR 依赖：pypdfium2 + rapidocr_onnxruntime（已 pip 装好）；机器 20 物理核 / 28 逻辑核、14 GB 空闲内存
- piper 离线语音：`pip install piper-tts`（1.9.1），模型 `_build/tts/de_DE-thorsten-high.onnx`，ffmpeg 在 `C:\Users\Administrator\tools\ffmpeg\bin`

## 8. 踩过的坑（省下这几小时）

1. **javac 21 + d8 8.2** 遇到非静态内部类（带 `this$0`）会抛 `NullPointerException: String.length() ... "<parameter1>" is null`。
   → `MainActivity` 里所有内部类必须 `static`，用显式 `act` 字段回指 Activity。
2. WebView 必须 `setAllowUniversalAccessFromFileURLs(true)` + manifest `usesCleartextTraffic`，否则 `file://` 页面 fetch 局域网 `http://` 被拦。
3. 折叠屏/外屏：manifest 已声明 `resizeableActivity` + `configChanges`，旋转折叠不重建 Activity —— 改布局别把这条弄丢。
4. 内置语音靠 `new Audio("audio/w/<索引>.opus")`，要 `setAllowFileAccess(true)` + `setMediaPlaybackRequiresUserGesture(false)`。
5. 语音优先级：内置 opus（词条 w / 例句 e / 常用句 p / 试听 x / 情景 s）→ `AndroidTTS` → Web Speech；覆盖不到才走系统 TTS。
6. JS 桥（页面按存在性探测）：`AndroidTTS` 的 `speak/status/openSettings/available`；`AndroidSync` 的 `start/stop/running/address/ip/publish/takePending`。
7. 拍立得卡现在是**全屏 + 浅色纸面**（2026-12-24 晚改）：`.tiles-screen` 是浅色渐变（#fbf6ea→#e9dec6），
   `.tiles-grid` 是 `position:absolute;inset:0` 的滚动层（gap 0、padding 0），每张 `.tile` 是 `width:100%;height:100%`（一屏一张），
   顶栏 `.tiles-top` / 进度条 `.tiles-prog` / 底栏 `.tiles-foot` 都是 absolute 浮层（z-index:3，半透明渐变底）；
   `.tile-face` 上 padding-top:46px（给顶栏让位），`.po-caption` min-height:96px + padding-bottom:48px（给底栏让位）。
   外屏（277×288）下有 `[data-surface="cover"]` 覆盖：`.tile-face` padding-top:32px、`.po-caption` min-height:74px。
   `cover.check.mjs` 四种尺寸实测 cardBox == 视口（277×288 / 300×320 / 390×844 / 1280×900），gap 0，横向溢出 0。
   注意 `.shell` 自带 `z-index:1` 的层叠上下文，底部导航 `.tabbar` 是 `z-index:50` 的兄弟节点 ——
   进词卡页时 `render()` 会给 `body` 加 `tiles-on`，CSS `body.tiles-on .shell{z-index:70}` 把整屏层抬到导航上面（不加导航会压在卡上）。
8. 词卡（`#/tiles`）2026-12-24 改成 **沉浸式拍立得**：`.tile-face` 白纸（#fffdf7）、`.po-photo` 是「照片区」（emoji + 德语词，
   `--c1/--c2` 每词不同色调），`.po-caption` 是底部留白（"轻点翻面"）；
   翻面**不用 3D**（2026-12-24 修「字体镜像」）：`.tile.on .tile-in` 跑 `@keyframes tileFlip`（scaleX 1→.04→1 的 2D 压扁再展开），
   正反面用 `.tile-front`/`.tile-back` 的 `opacity`+`visibility` 切换（`.tile.on .tile-front` 隐藏、`.tile.on .tile-back` 显示），
   `.tile` 上**没有** `perspective`、`.tile-in` 上**没有** `preserve-3d`、任何地方都**没有** `rotateY` —— 之前用
   `.tile-in{rotateY(180deg)}` + `.tile-back{rotateY(180deg)}` + `backface-visibility:hidden`，某些 WebView 忽略 backface-visibility 时背面文字会镜像显示。
   背面 `.po-photo` 里是 `.t-zh` + `.t-ex`，`.po-caption` 里是 `.t-rate` 两个按钮；
   评分后不重排整页，只改卡片 class/`#tilesStat`/`#tilesBar` 并 `scrollIntoView` 到下一张未评的词；`#tilesPos` 显示 "3 / 20 张"。
   20 张卡一次性渲染（今天计划的全量），滚动位置存在 `TILES.scroll`，翻面/评分不丢位置。
   改结构时别动 `.tile.on .t-zh`、`[data-tr="known"]`、`[data-tpage]`、`#tilesStat`、`#tilesPos` 这些测试钩子。
   旧的「分页磁贴网格」代码在 `_cards/_apply_polaroid.py` 里有替换前的说明，`tilesPer()` 已删除。
9. **音频下标 = LEX 下标**：删词会让后面所有词的音频错位。2026-12-24 已用 `_audio_remap.py` 按词条文本重映射；
   以后别直接删 LEX 行，要删就同步重映射（或只改内容不动顺序）。
10. OCR 抽词很脏：丢变音（`uber`/`mochte`/`namlich`）、丢空格（`diekinder`/`gutentag`）、中文拼音混入（`zhe`/`shang`/`wo`）、
    英文原书照录（`listen`/`repeat`/`write`）。`_cards/_newlex_filter.py` 用英文停用表 + 人名表 + 语法术语表 + 变音还原后查 LEX 来过滤；
    从 OCR 里真捞到的干净新词只有几十个（Sprecherin / Modelltest / Wortliste / Hörtext / urheberrechtlich / allerdings / unbedingt …）。
11. `build_wk.ps1` 会把 `_build\tts\audio` 整个复制进 `assets\audio`（约 11 MB / 11617 个文件），
    所以换音频目录后**必须重新打包**才会进 APK；`_cards/_audit.py` 查的是 `_build/wk/assets/audio`，不是 `_build/tts/audio`。
12. **视频摘要里的德语被写成英语**（2026-12-24 用户发现）：whisper 是 `language=zh` 跑的，德语词常被写成英语拼法，
    如 Hello/Hi（应为 Hallo）、Hanover→Hannover、Nominative→Nominativ、Inspector→Inspektor、catalog→Katalog、
    surfing→Surfen、Fitness Center→Fitnesscenter、Yoga Course→Yogakurs、Housemaster→Hausmeister、Party Service→Partyservice、
    Marketing Manager→Marketingmanager、Personal Manager→Personalmanager、Student Activities→Studentenaktivitäten、
    Information Center→Informationszentrum。已用 `_cards/_fix_videos_en.py` 修 gw 15 条 / kp 4 条 / sg 87 句（备份 `VIDEOS.json.bak_en`）。
    **保留**的英文名：Sweet Dreams（店名）、Who's Who（文章标题）、Wheel Map（项目名）、Park Ranger（德国官方职业名）。
    转写 `sg` 里仍有大量 ASR 英文噪声（the/and/is…），那是 `language=zh` 的识别结果，改不了，只能当大意看。
13. **资料库「看图」（2026-12-24 新增）**：图解词典 6 本 + 绘本漫画 19 本 = 25 本，PDF 每页渲染成 WebP（480px 宽、q45），
    共 **2748 页 / 61.7 MB**，放在 `_build/wk/assets/img/lib/<书序号>/<页>.webp`（书序号 = LIBRARY.json 里 books 的下标，
    1 起页）。生成脚本 `_cards/_build_images.py`（可重跑，已有页跳过）；跑完会在 LIBRARY.json 每本书上写 `img: 页数`，
    所以之后要 `build_data.py` → `build.py`。网页版旁边也放了一份 `img/`（`<工作目录>\img\lib\...`），APK 里是 `assets/img/lib/...`，
    页面里统一用相对路径 `img/lib/<bi>/<p>.webp`（不需要注入 base）。
    UI：资料库每本书多一张封面缩略图 `.libthumb` + 「🖼 看图 · N 页」按钮（`data-libimg`），点进 `#/libimg/<bi>` 整屏查看器
    （`.libimg-screen`，顶栏书名+页码+✕、中间 `<img id="libimgPic">`、底栏 ‹ ›，点图翻下一页、左右滑动、键盘 ← →）。
    同样要 `body.libimg-on .shell{z-index:70}` 才不会让底部导航盖住。单页 10~70KB，OCR 仍能读出图上文字（480px 够用）。
    **体积代价**：APK 从 54 MB 涨到 116 MB；嫌大就少收几本或把 `_build_images.py` 的 `W/Q` 调小再重跑。

## 9. 已知边界 / 可接手的方向

- 转写是机器识别（whisper `language=zh`），德语词常被识别成中文同音字或英语拼法，要点只保证「大意」，**不能当逐字稿引用**。
  2026-12-24 已把摘要层（gw/kp）和转写里 17 个明显的「德语写成英语」改回德语；`sg` 里仍有大量 ASR 英文噪声（the/and/is…），只能当大意看。
- 视频数据的两个已知缺口：7 个视频没有德语词（i = 6, 87, 154, 172, 329, 333, 334）；1 个视频只有 3 条要点（i = 172，其余 17 个是 4 条、408 个是 5 条）。
- 资料库 42 本（43 个文件，1 个重复副本）；讲义 40 份从库里拿掉了，源文件仍在 `E:\德语`。32 本 OCR 书的文字有空格/变音缺陷（见上）。
- 视频详情页目前是「要点 + 逐句 + 定位课程单元」，没有播放器（源码里没有 `<video>`/`<audio>` 标签，视频不在包里）。
- 6573 词里 5811 个只带等级标签、不挂课程单元（`X-A1`…`X-B2`），「学这一课」只能覆盖 762 个词。
- 1876 个词没有例句（因此没有 e 音频）；31 个词条的中文仍是「X的复数/过去分词」式的说明（词根条目缺失）。
- 圆表（⌚）布局比手机/外屏薄，功能入口有裁剪，需要时再补。
- 未做自动化回归：`browser.check.mjs` 那几个脚本依赖手动起的服务器与调试口。

## 10. 新会话开场建议

> 项目在 `...\default-workspace`，产物是 `deutsch-wortkarten.html` 与 `Wortkarten-5.0.apk`（详见 `HANDOFF-Wortkarten.md`）。
> 改动请走「改 `_cards/src/*` → build_data.py → build.py → build_wk.ps1」三步，改完跑 `_cards/test` 的 engine/ui 两套测试。
> 这次要做的是：______

## 11. GitHub 托管 + 每日反馈巡检（2026-12-25 起）

- 仓库：https://github.com/ruxb22488/deutsch-wortkarten （private，main），账号 ruxb22488（用户自己注册登录）
- Release v5.0：Wortkarten-5.0.apk（116.3 MB）+ img.zip（61.9 MB）；仓库里 2956 个文件 / 约 113 MB（含 img/ 2748 张）
- 本机直连 github.com 被 SNI 阻断/限速（api.github.com 可直连），所以用 Git Data API 推送（限速 ~0.85 s/请求，
  图片 2748 个 blob 传了约 40 分钟）。PAT 存在 %USERPROFILE%\.gh_wortkarten_token（30 天过期，约 2027-01-23）
- 每日 09:00 定时任务：python _cards/_gh_feedback.py → 看 issue/评论 → 只做小修（不动主体功能）→
  build_data.py → build.py → engine/ui 测试 → build_wk.ps1 → 回复 issue + Release 更新说明 → --seen
- 仓库是 private；要公开前先删 img/（版权书页图）。

## 12. 5.1 更新（2026-12-25）

- **阅读器**：新路由 `#/read/<书序号>`（资料库每本书多了「📖 阅读」按钮）。全屏阅读 `b.text`，
  按 `\n+` 切段，一次渲染 120 段（滚动到底自动续），进度存在 `localStorage["wk.read.<bi>"] = {idx,font,pct}`，
  重新进入自动回到上次段落；字号 A−/A＋（14–30px）。CSS 在 `.reader-screen` 那段。
- **看图缩放 + 提亮**：`.libimg-body img{filter:brightness(1.25) contrast(1.05) saturate(1.04)}`；
  缩放直接改 img 的 `transform: translate() scale()`（z 1–5），双击/双指捏合/＋− 按钮，放大后拖动（clampPan），
  翻页时 reset 到 100%。`touch-action:none`。
- **词卡美化**：纸面 radial-gradient、照片区边框+阴影、顶部胶带（`.tile-face::before`）、
  词组形式（`t-forms`）、`t-say` 胶囊按钮。
- **听读音**：卡面 `🔊 听读音`（`data-speak=w[0]`）、背面 `🔊 听例句`（`data-speak=w[3]||w[0]`），
  走原来的 `speak()`（APK 内置离线语音）。tiles 里单独绑了 stopPropagation，不会误翻面。
- **例句 + 详解**：背面显示德语例句 `w[3]` + 中文 `w[4]`；详解用 `w[8]`（note），
  没 note 的词（A1–B2 基本都没有，只有 4 个 X- 单元有）用兜底：词性 + 词形 + 主题 + 出处单元。
- 测试：engine 96/96、ui 158/158（新增 8 条：缩放控件、brightness CSS、阅读入口、阅读器整屏、
  字号+进度、分段渲染、听读音、例句+详解）；AUDIT PASS。
- APK：`Wortkarten-5.0.apk` 重新打包 121,910,377 B（v1+v2+v3 签名）。**12-25 12:00 已上传 GitHub：Release v5.1（asset Wortkarten-5.1.apk），main 提交 5a02e3d28aa5df29da0e32f3b881698dedd2919e**。
- 看图也记页码：`localStorage["wk.img.<bi>"]`，资料库点「看图」时 `UI.libimgPage = 0` 走记忆值。

## 13. 6.0 原生安卓版（2026-12-26 发布）

- **工程**：`_build/wk_native/`（Java 原生控件，**没有任何 WebView**），包名不变 `com.dsh.wortkarten`，
  versionCode 3 / versionName 6.0，签名沿用 `_build/release.keystore`（可直接覆盖安装 5.1）。
  文件：`MainActivity.java`（五页签：今日 / 词卡 / 测验 / 资料库 / 我的）、`Data.java`（数据 + 进度）、
  `Speaker.java`（离线 opus + 系统 TTS 兜底）、`ReaderActivity.java`（文字阅读）、`ImageActivity.java`（看图）。
- **数据**：`python _cards/build_native_data.py` → `_build/wk_native/assets/wk.json`（9.5 MB：
  words 6573 / units 50 / themes / books 42，book 带 text 和 img 页数）。
  另拷入 `assets/img/`（2748 webp）与 `assets/audio/`（11617 opus，**未压缩存储**，openFd 才能用）。
- **打包**：`powershell -File _build/build_wk_native.ps1` → `Wortkarten-6.0.apk`（约 119 MB）。
  步骤同旧脚本（aapt2 → javac → d8 → add_dex.py → zipalign → apksigner），中间多一步
  `python _build/strip_enclosing.py <classes>`。
- **踩坑（重要）**：本机 build-tools 34 的 d8（R8 8.2.2-dev）遇到「非静态内部类 / 实例上下文里的匿名类」
  会 `NullPointerException: String.length() ... parameter1 is null`（合成的 this$0 / val$ 参数在
  MethodParameters 属性里 name_index=0）。`strip_enclosing.py` 把所有 .class 的 MethodParameters
  属性删掉就过了（纯元数据，不影响运行）。另外 PS 5.1 读 UTF-8 无 BOM 的中文注释会把下一行吞掉，
  `build_wk_native.ps1` 必须存成 **UTF-8 with BOM**。
- **原生版功能**：今日 20 词（复习≤8 + 新词）、拍立得词卡翻面 / 🔊 / 例句 / 详解 / ✓✗、4 选 1 测验 10 题、
  资料库 42 本（文字→阅读器 A−/A＋/进度；有图→看图 点击翻页 / 双击 / 双指 / 拖动 / 亮度 1.25）、
  我的（统计 / 自动朗读 / 语速 / 重置）。进度存 SharedPreferences（`wk`：mastered / review / daily / read_<bi> / img_<bi> / font / rate / tts）。
- **已知**：原生版读不到旧 WebView 的 localStorage，升级后学习进度从新开始；无真机/模拟器可测，只做了
  静态校验（aapt2 badging、apksigner verify、dex 里无 WebView / 无 index.html、assets 数量对）。
- **发布**：`python _cards/_gh_publish.py --version v6.0 --apk Wortkarten-6.0.apk --html deutsch-wortkarten.html
  --msg "Wortkarten v6.0：原生安卓版 + HTML 双版本"`（脚本已支持同 tag 复用 release、同名 asset 重传）。

## 14. 两个新仓库（2026-12-26 12:00 一起发）

- 用户要求：HTML 版和原生版分到**两个仓库**，每个仓库 README 都用**中 / 英 / 德**三语介绍。
- 方案（用户确认）：`ruxb22488/wortkarten-web` **private**、`ruxb22488/wortkarten-android` **public**（用户确认 APK 可公开）。
- 脚本 `_cards/_gh_publish_two.py`（在 `_gh_publish.py` 之后跑）：
  1. 老仓库 PATCH `is_template=true` → `POST /repos/{old}/generate` 秒拷出 `wortkarten-web`（2748 张 img 不用逐个传），
     再用一次 tree 提交删掉 `_build/`、`HANDOFF`、`DAILY.md`、`_cards/_gh_*.py`，README.md 换成三语版
     （`_cards/README_web.md`）。保留 `_cards/` 源码 + `img/` + html + CHANGELOG。
  2. `POST /user/repos` 建 `wortkarten-android`（public），Contents API 逐个 PUT 32 个文件：
     `app/src/main/java/...`、`AndroidManifest.xml`、`res/`、`assets/wk.json`、`tools/`（build_apk.ps1 /
     build_native_data.py / strip_enclosing.py）、三语 README（`_cards/README_android.md`）、CHANGELOG。
  3. 两个仓库各建 Release v6.0：web 挂 `deutsch-wortkarten.html`，android 挂 `Wortkarten-6.0.apk`。
- 注意：原生仓库**不放** `assets/img`、`assets/audio`（体积大），APK 里已有；README 里写明了。
- 三语 README 源文件：`_cards/README_web.md`、`_cards/README_android.md`（改完要重跑脚本或手动 PUT 更新）。

## 15. 6.0 原生版补功能（2026-12-25 晚）

用户反馈：「功能不能少，词卡不能翻面，找不到交际和拼写入口」。已修 / 已加：

- **词卡翻面修好了**：`buildCards` 里 `ScrollView face` 会吃掉触摸，原来只给 `card` 绑了 OnClickListener。
  现在 `card` / `face` / `body` 三层都绑同一个 flip 监听。
- **页签改成 今日 / 词卡 / 学习 / 资料库 / 我的**；「学习」是 `buildStudy()` 中心（8 个入口），
  「测验」从页签降级成中心里的一张卡（`studyQuiz` 标志，`initQuiz()` 里置 true，点「学习」页签时复位）。
- **新 Activity `StudyActivity`**（`mode` extra：spell / scenes / grammar / handbook / review / course / vocab）：
  拼写测试（今天 20 词，norm 时 ä→ae 等、可省冠词）、情景交际（16 场景：对话 + 句型 + 小测验，台词走 `audio/s/<n>.opus`）、
  语法练习（GRAM 60 填空 + GRAM_EXTRA 45 选择）、语法手册（HANDBOOK，Html.fromHtml）、待复习（prefs review）、
  课程（50 单元：语法点 / 常用句型 `audio/p/<n>.opus` / 视频要点 kp / 单元词表）、词库搜索（限 200 条）。
- **wk.json 新增**：`scenes`、`gram`（合并 105）、`videos`（去掉 sg 转写，只留 kp/gw，233 KB）、`handbook`、`units` 改回全量。
  → 9.9 MB。`build_native_data.py` 已改。
- **Speaker** 加 `speakP(n,text)` / `speakS(n,text)`；`Data` 加 `phraseIndex` / `sceneLineIndex` / `scenePhrIndex` / `unitWords` / `unitVideos`。
- **新坑**：类一多（75 个）d8 命令行会 `The command line is too long` → 打包脚本改成先 `jar cf classes.jar -C classes .`
  再把 jar 交给 d8。
- **第二轮（21:20 之后）补齐剩下三项**：
  - 词库：等级筛选（全部 / A1 / A2 / B1 / B2，`Data.levelOf()` 规则同网页版：`X-B1` → `B1`）+ 按 25 个主题浏览 + 「再看 200 个」分页。
  - 视频逐句转写：`build_native_data.py` 另外写 `assets/sg.json`（6.6 MB，426 条，按 videos 下标对齐），
    原生版 `Data.loadSg()` 懒加载（不进 wk.json，免得启动解析 16 MB）；课程 → 视频卡 → 「📝 逐句转写」。
    videos 里补了 `cr` / `ls` 两个字段。
  - 局域网同步：新 `Sync.java`（ServerSocket 8787 + HttpURLConnection 客户端，协议同旧 WebView 版：GET/POST `/state`、GET `/ping`），
    StudyActivity `mode=sync` 页面：开/关接收、对方地址、拉取/推送。载荷同时带 `mastered`/`review`/`read`/`img`（原生）和
    `rec`（网页版格式，p≥3 = 已掌握）两套字段，所以能和 HTML 版互相同步（只对齐「已掌握 / 待复习」两档，精细光点 p 丢失）。
    **Manifest 因此加了 `INTERNET` 权限 + `usesCleartextTraffic="true"`**（targetSdk 34 默认禁明文 HTTP，不加就拉不到）。
- 至此网页版的主要功能原生版都有了；剩下没搬的只有「统计」页里的细项（连续天数 / 经验值）和网页版的「词义类型」筛选。

## 16. 拍立得词卡改版 + 变位（2026-12-25 晚）

用户：「拍立得词卡要有一点凌乱感，有挂着的照片的感觉，词的信息要齐全，要能显示变位规则」。

- **变位数据 `_cards/data/CONJ.json`（新）**：`_cards/build_conj.py` 生成，key = LEX 下标，
  值 `{p:[ich,du,er/sie/es,wir,ihr,sie], pr:过去式, pp:第二分词, r:规则一句话}`。1149 个动词，24 条非动词原形（kam/ist/…）跳过。
  **现在时 6 个人称全部按规则生成，不再用 LEX 里的 forms** —— 原数据 1018 条被截断在 91 字（少了 sie/Sie 和半个过去式），
  149 条只有过去式/分词，而且现在时错误很多（halten→haltest、fangen→fangst、sitzen→sitzst、abgeben→gebst）。
  规则：`VOWEL`（e→i/ie、a→ä、au→äu 的强变化词表）、`PREFIXES`（可分前缀，长前缀优先）+ `NON_SEP`/`FORCE_SEP` 白黑名单、
  `FULL`（sein/haben/werden/tun/wissen/情态动词手写）、`needs_e`（-t/-d 及部分 -m/-n 结尾补 e）、`-s/-ß` 结尾 du 只加 -t。
- **接数据**：`build_data.py` 的 data 加 `"conj": CONJ` → data.js 里 `DATA.conj`；`build_native_data.py` 的 wk.json 也加 `"conj"`（wk.json 10.1 MB）。
  `Data.java` 加 `conj` 字段 + `conjOf(i)`。
- **网页版**（`_cards/src/views.js` 的 `card()` + `style.css` 的 tiles 段）：
  每张卡 = 挂绳 `.tile-str`（屏幕顶垂到卡片）+ 木夹 `.tile-clip`（`.tile-in` 里，注意不能放 `.tile-face` 里，会被 `overflow:hidden` 裁掉）
  + 卡片 `.tile-in`（`--tilt` 歪 ±2.6°、`--dx/--dy` 错落 ±10px、纸面阴影）+ `.tile-flip`（2D 压扁翻面动画，保持不用 rotateY）。
  正面：等级 / emoji / 单词 / 词形 / 光点 / 🔊 听读音。背面：释义、词性·类型·主题 chips、**变位表**（6 人称 + 规则 + 过去式·第二分词）、
  例句（德 + 中）、详解、出自单元、🔊 听例句、✗ 忘了 / ✓ 会。背面内容区 `overflow-y:auto` 可滚，滚区点击不翻面（`[data-tflip]` 的「↩ 正面」按钮翻回）。
- **安卓版**（`MainActivity.buildCards`）：同样的挂绳（View）+ 木夹（View 压在卡片上沿）+ 卡片 `setRotation(±1~2.2°)` + `setElevation`；
  正面等级/词形/已会标记/🔊 听读音，背面 chips + 变位表（`Data.conjOf`）+ 例句 + 详解 + 出自 + 🔊 听例句；新增 `chip(String)` 小工具。
- 验证：HTML 用无头 Edge + CDP（`_build/cdp.js`）量过 20 张卡正反面 `scrollHeight == clientHeight`（无溢出）、夹子在 tile-in 下；
  APK `apksigner verify` OK，dex 里能找到「现在时变位」等字符串。APK 121.9 MB。

## 17. 外屏适配 + 原生动画 + 纸纹背景（2026-12-25 夜）

用户：「优化原生版在 zflip5 外屏上的显示，词卡显示不完整，原生版添加动画，ui 和 html 版本不要太大变化，滑动时要自动隐藏导航栏，背景要有质感」。

- **外屏（720×748 / density 2.0 → 360×374dp）**：`MainActivity.compact()` = `heightPixels / density < 560`。
  `buildCards()` 里所有字号 / 间距 / 按钮高度 / 木夹尺寸都按 `cm` 取小值（emoji 48→26sp、单词 34→22sp、按钮 46→38dp…），
  卡片 `body` 用 `Gravity.CENTER` + `ScrollView fillViewport` 居中；`box/root.setClipChildren(false)` 防止旋转的卡片圆角被裁。
- **动画**：`flipCard()`（scaleX 0.06 → 换面 setTab(1) → 展开，和网页版 tileFlip 同思路）、emoji 用 `OvershootInterpolator` 弹一下、
  `setTab()` 新页面 alpha 0→1 + translationY 8dp→0 淡入、导航栏高度 0↔52dp 用 `ValueAnimator` 动画。
- **滚动自动隐藏导航栏**：`autoHideNav(ScrollView)`（`setOnScrollChangeListener`，API 23）→ 下滑 `hideNav(true)` 把 nav 高度动画到 0，
  上滑 / 到顶再恢复；`setTab()` 里 `showNavInstant()` 复位。4 个主页面 ScrollView 都挂了（`return sv;` 前一行）。
  网页版同步：`style.css` 加 `.tabbar{transition:transform}` + `body.navhide .tabbar{transform:translateY(110%)}`，
  `views.js` 里 window scroll 监听（往下滑 >6px 加 `navhide`，往上滑或 y<=8 去掉，tiles 全屏时不参与）。
- **背景质感**：`paperBg()` = `GradientDrawable` 竖向渐变 + 72dp 见方噪点 `Bitmap` 平铺（`BitmapDrawable.setTileModeXY(REPEAT)`），
  用 `LayerDrawable` 叠起来；`root.setBackground(paperBg())`，导航栏上方加 1dp 细线。
- 编译：`powershell -File _build/build_wk_native.ps1` → 119,005 KB，apksigner verify OK，dex 里能找到 flipCard / paperBg / autoHideNav / compact。
- HTML：`build.py` 重出，engine 96/0、ui 158/0。

### 17.1 词卡全屏（同一晚，用户追加）
- 用户：「词卡不要下方的会不会控制，而且词卡不是全屏的」→ 原生 `setTab()` 里 `t == 1` 时 `nav` + `hair` 设 `GONE`（退出时恢复），
  `buildCards()` 删掉底部 `bot` 那排（✗ 忘了 / 🔊 / ✓ 会），评分按钮改到背面 body 末尾（`rateCard(idx, known)` 辅助方法），
  顶栏右侧加 ✕（`setTab(0)`）。网页版本来就是全屏 + 背面评分，没动。

### 17.2 词卡页彻底对齐网页版（同一晚，用户追加）
- 用户：「词卡要全屏，不要上方拍立得词卡题目。现在词卡翻页的时候屏幕会跳一下。原生版要和 html 版一样的 ui」。
- 原生 `buildCards()`：顶栏改成「已会 N · 今日 x/y」+ 🔀（`shuffleCards()`，`cardOrder` 字段）+ ✕；`ProgressBar` 进度条；
  底部 `‹ (i+1) / N 张 · 共 N 词 ›`（`prev/next` 改 `cardPos`）；标题「拍立得词卡」删掉。
- **跳屏原因**：`setTab()` 给新页面加了 alpha 0→1 + translationY 8dp→0 的淡入，词卡页每次翻面都重建 → 整页在动。
  现在 `if (t != 1)` 才做淡入，词卡页直接静态重建。
- 网页版 `views.js` 的 `tiles-top` 去掉 `<b>拍立得词卡</b>`；`ui.test.cjs` 里「磁贴页渲染」断言从找「拍立得词卡」改成找 `tiles-top`。

### 17.3 首页 = 单词测试、导航 = 网页版 8 项（同一晚，用户追加）
- 用户：「整个原生版的界面就要 html 这样的，第一个页面应该是单词测试而不是词卡」。
- `buildToday()` 重写，对齐网页版 `renderHome`：
  问候（`greeting()`）+ `今天学一点德语` + lead 文案 → 主按钮 `▶ 开始今天的单词测试`（`initQuiz(); setTab(2)`）
  → 一行 `复习 N 词`（`openStudy("review")`，0 词时 alpha 0.45）+ `📸 拍立得词卡`（`setTab(1)`）
  → 卡片 `Tagesplan · 今日 20 词`（`done/total 词` + ProgressBar + 今日列表/还剩/熟记 + `✍️ 拼写今日词`）
  → 卡片 `Fortschritt · 总进度`（`statCol()`：熟记词 / 待复习 / 词库）
  → 卡片 `Werkzeuge · 学习工具`（8 个小按钮两两一行：spell/scenes/grammar/handbook/review/course/vocab/sync + 📚 资料库 → `setTab(3)`）
  → 今日 20 词列表（点击跳到那张词卡）。
- 底部导航 `names` 从 5 项换成网页版的 8 项：今日 / 课程 / 词库 / 复习 / 语法 / 拼写 / 情景 / 统计；
  `navLabels = new TextView[8]`；点 1~6 走 `navMark(idx); openStudy(mode)`，7 → `setTab(4)`（我的/统计页，含设置）；
  `setTab` 里高亮改成 `navMark(t == 0 ? 0 : (t == 4 ? 7 : -1))`；新增 `onResume()` 复位高亮。
  `buildStudy()`（学习中心）和 `buildLibrary()` 不再在导航里，改由首页按钮进入（setTab(2)/setTab(3) 仍可用）。

### 17.4 测验可滚动 / 今日词表折叠 / 去评分按钮 / 滑动手势（同一晚，用户追加）
- 用户：「进入测验后显示不全，无法滑动。每日 20 词设置默认折叠，词卡背面的会不会删除，设置侧向滑动翻面，上下滑动下一张」。
- 测验：`buildQuiz()` 改成外壳（ScrollView + `autoHideNav`），原函数改名 `buildQuizInner()`；里面 `fin` 的 `weight=1` 布局参数改成 WRAP_CONTENT。
- 今日词表：`todayListOpen` 字段（默认 false），标题行右边 `展开 ▾ / 收起 ▴`，列表放 `listBox` 里原地 `setVisibility`，不重建页面。
- 词卡背面：删掉 `rate` 那排按钮和 `rateCard()`；网页版 `views.js` 的 `po-caption` 里的 `t-rate` 也删了，`ui.test.cjs` 相应去掉两条评分断言（156 通过）。
- 手势：`box` 改成匿名 FrameLayout 子类，`dispatchTouchEvent` 里记 ACTION_DOWN/UP，`|dx|>40dp` 且横向为主 → `flipCard()`；`|dy|>50dp` 且纵向为主、且 ScrollView 没滚（`cardFace.getScrollY()` 变化 < 6dp）→ `nextCard()`。
  新增字段 `cardFace`；新增 `nextCard()`（cardPos++，showingBack=false，setTab(1)）。
- 测验答题后 `Data.mark(this, idx, 答对)`，进度不再依赖词卡按钮。

## 18. 版本号规则（2026-12-25 起，用户定的，以后每轮遵守）

- 只修 bug / 小改动（不加功能、不动 UI）→ `1.0.0` ~ `1.0.9`
- 加功能或改 UI → `1.x.0`
- 底层重构 → `x.1.0`
- **当前版本定为 1.3.2**（versionCode 4）。

已改的地方：
- `_build\build_wk_native.ps1`：`--version-code 4 --version-name 1.3.2`，产物 `Wortkarten-1.3.2.apk`
- `_build\wk_native\AndroidManifest.xml`：versionCode 4 / versionName 1.3.2
- `_cards\_gh_publish.py` 默认 `--version v1.3.2 --apk Wortkarten-1.3.2.apk`
- `_cards\_gh_publish_two.py` TAG = `v1.3.2`，asset 名同步
- `CHANGELOG.md` 顶部加规则说明，v6.0 段改名 `v1.3.2 · 2026-12-26`；`README.md` / `_cards\README_android.md` 里的 APK 名同步
- 定时发布任务（schedule-576fc428…）的 prompt 已改成 v1.3.2 / Wortkarten-1.3.2.apk
- 老文件 `Wortkarten-6.0.apk` 还留在工作目录（没删），新的是 `Wortkarten-1.3.2.apk`

## 19. 词卡上滑上一张 + 资料库高清图片（2026-12-25 夜）

- 用户：「词卡上滑上一张，下滑下一张。把资料库的所有图片全部按照最高清晰度写入」。
- 手势：`MainActivity` 的 box `dispatchTouchEvent` 里，纵向滑 `dy < 0 → prevCard()`，`dy > 0 → nextCard()`（新增 `prevCard()`）；左右滑仍是 `flipCard()`。
  提示文案改成「左右滑翻面 · 上滑上一张 · 下滑下一张」。
- 版本：按用户规则（改 UI/加功能 → 1.x.0）升到 **1.4.0**（versionCode 5），产物 `Wortkarten-1.4.0.apk`；build 脚本 / manifest / 两个发布脚本 / README / CHANGELOG / 定时发布 prompt 都同步成 1.4.0。
- **资料库高清图片：被阻塞**。现有 2748 张（25 本：19 绘本漫画 + 6 图解词典）是 480px 宽 WebP q45，
  由 `_cards/_build_images.py` 从 `E:\BaiduNetdiskDownload\德语漫画书合集\*.pdf` 渲染而来；
  现在 **E: 盘不存在**（只有 C: / D:），C:/D: 全盘按文件名搜 `Waldo|漫画|Bildw|Bildwörterbuch`、`*.pdf` 都没有副本，GitHub 仓库里也没有 PDF。
  → 没法重新按高分辨率渲染。等用户接上 E: 盘（或给出 PDF 路径）后再跑。
- 已把 `_cards/_build_images.py` 改成带参数：`--w N`（0 = 按页面点数 × --scale）、`--scale S`、`--q Q`、`--force`、`--only i`，
  默认值保持 480/45 不变。接上盘后建议：`python _cards\_build_images.py --w 1600 --q 92 --force`，
  再拷到 `img\lib` 和 `_build\wk_native\assets\img\lib`，重出 HTML + APK。

## 20. 资料库高清图（2026-12-26 凌晨）

- 用户：E 盘插上了，「不用担心安装包大小，直接拉满」，「这个版本 27 号再发」。
- 源 PDF 回到 `E:\BaiduNetdiskDownload\德语漫画书合集\`（28 个文件 535MB）。
- `_cards/_build_images.py` 新增 `--native`（每页按「内嵌图原始像素宽 / 页面点数」渲染，下限 `--scale`，上限 6.0）、`--lossless`、`--q`、`--force`。
  注意：`arg()` 里的 `global` 要带上 NATIVE/LOSSLESS，否则参数不生效（踩过一次）。
- 先跑了无损（`--native --lossless --force`）：2748 页，2.35GB，42 分钟。打出来的 APK **2.52GB** → 超过 GitHub Release 单文件 2GB 上限；
  而且 `_build/add_dex.py` 用 zipfile 追加 dex 时，偏移 > 2GB 会写 zip64，zipalign 34 读不了（"Unable to open as zip archive"）。**这条路走不通。**
- 改用 **`--native --q 100 --force`**：1.29GB 图，16 分钟；APK **1.34GB**（1,442,178,048 B），验签通过，versionName 1.4.0 / versionCode 5。
  像素尺寸和无损版完全一样（原生分辨率），q100 视觉无损。
- 拷贝：`_build/wk/assets/img/lib` → `img/lib` → `_build/wk_native/assets/img/lib`（三处都是 2748 张 / 1.29GB）。
- 网页版仓库的图片：新写 `_cards/_gh_push_img.py`（Git Data API，逐个 blob，0.85s 限速，2748 张全部有变化），推到 `ruxb22488/deutsch-wortkarten` 的 main。
  12-27 的 `_gh_publish_two.py` 从模板仓库拷出来的 web 仓库就会带上高清图。
- 发布定时任务已改到 **2026-12-27 12:00**（schedule-576fc428…），prompt 仍是 v1.4.0；CHANGELOG 的 v1.4.0 日期写成 2026-12-27。

### 20.1 高清图推送结果

- `_cards/_gh_push_img.py` 把 2748 个 blob 全传上去了（约 76 分钟，0.85s 限速），但最后一次性建 2748 项的 tree 时 GitHub 返回 502/504（超时）。
- 续跑 `_cards/_gh_push_img2.py`（只建树）也是 502/504。
- 再写 `_cards/_gh_push_img3.py`：**按目录分层建树** —— img/lib/<书号> 每本一棵子树（42~487 项，1~7 秒），再 img/lib、img、根树（base_tree 覆盖 img），最后 commit + PATCH ref。一次成功。
- 提交 `7407e349295a5810ab854bdfd583f1cea85d1aca`（main）。远端 img/ 2748 张，合计 1321 MB。
- 结论：GitHub 建 tree 时条目太多（或引用的大 blob 太多）会超时，要分层建。

## 21. 两个新仓库都改成公开（2026-12-26 凌晨，用户追加）

- 用户：「对了，两个仓库都要公开」。
- `_cards/_gh_publish_two.py`：web 仓库 `"private": False`（原来 True），docstring 同步成 public。
- `_cards/README_web.md` 三语说明里「本仓库为 private / This repository is private / Dieses Repository ist privat」改成 public 措辞，
  并写明书页扫描版权归原作者与出版社、仅供个人学习、请勿商用或再分发。
- 12-27 12:00 的定时发布 prompt 里也把 `wortkarten-web` 的 **private** 改成 **public**。
- 两个仓库还没建（12-27 才建），所以 GitHub 上不需要改可见性。

## 22. 修复：看图缩放用不了（2026-12-26 早上，v1.4.1）

- 用户：「缩放功能用不了」——原生版资料库 → 看图。
- 原因：`ImageActivity` 用 `ScaleType.MATRIX` + 单位矩阵，`scale=1` 时图片按**原始像素**画在左上角。
  以前图是 480px 宽、和屏幕差不多所以看着还行；换成高清图（1000~8000px 宽）后，1 倍就比屏幕大好几倍，
  而缩放下限被钳在 1.0 → 整页看不全、也缩不回去，等于缩放废了。
- 修法：
  - 新增 `baseScale`（`computeBase()`：`min(屏宽/图宽, 屏高/图高)`）——**1 倍 = 整页铺满屏幕**；
  - `applyMatrix()`：`setScale(baseScale*scale)` + 居中平移 + 拖动偏移；
  - `zoomTo(ns, fx, fy)`：以手指/双击点为焦点缩放（保持焦点下的图像点不动），1×–5×；
  - `clampPan()` 改成按 `图宽*s - 屏宽` 算边界；
  - 双击 2.2× 放大 / 再双击还原；切页重置；
  - `iv.addOnLayoutChangeListener` 里重新 clamp + applyMatrix（转屏/首次布局）；
  - 解码时 `inJustDecodeBounds` + `inSampleSize`（长边 > 4096 才降采样，2748 张里只有 29 张 ≥4000px 会降；最大 7501×8410 那张从 252MB 降到 63MB）；
  - manifest 加 `android:largeHeap="true"`。
- 版本：按「修 bug → 末位 +1」升到 **1.4.1**（versionCode 6），`Wortkarten-1.4.1.apk`（1.35GiB），验签通过。
  build 脚本 / manifest / 两个发布脚本 / README / CHANGELOG / 定时发布 prompt 都同步成 1.4.1。

## 23. 两个 APK 都发（2026-12-26 晚，用户要求）

- 用户：「Java 原生控件那版和 WebView 壳两版都要，都要包含全部内容的 apk」。
- 原生：`_build\build_wk_native.ps1` → `Wortkarten-1.4.1.apk`（1.35GiB，无 WebView）。
- WebView 壳：`_build\build_wk.ps1` → `Wortkarten-1.4.1-webview.apk`（1.35GiB，assets: index.html 17.85MB + img 2748 张 1.29GiB + audio 11617 条 47MB）。
  - 注意：壳工程的 `_build\wk\AndroidManifest.xml` 里写死 `versionCode=2 / versionName=5.0`，会盖掉 aapt2 的 `--version-code/--version-name`，**两处都要改**。
  - 壳工程 assets 就是 `_build\wk\assets`，`img/lib` 早就是高清版（渲染输出目录就在这），所以壳版自动带高清图。
  - 两个包同包名 `com.dsh.wortkarten`、同签名、同 versionCode 6 → 装一个会覆盖另一个（二选一）。
- 发布脚本：`_gh_publish.py` 新增 `--apk2` 参数（第二个 APK），`_gh_publish_two.py` 的 android 仓库 Release 同时挂两个 APK。
  12-27 12:00 的定时任务：`--apk Wortkarten-1.4.1.apk --apk2 Wortkarten-1.4.1-webview.apk --html deutsch-wortkarten.html`。

## §24 v1.5.0 · 渐进式课程 + 三层测试 + 听力 / 阅读理解（2026-12-27）

- 版本 **1.5.0**（versionCode 7）；两处 AndroidManifest（`_build\wk_native\AndroidManifest.xml`、`_build\wk\AndroidManifest.xml`）与两个构建脚本的 `--version-code/--version-name`、`$apk` 文件名已同步。
- **网页版**（`_cards\src\views.js` + `style.css`）：
  - 单元页 `renderUnit` 改成 5 步渐进：① 词汇 ② 句型 ③ 语法 ④ 练习 ⑤ 任务；步骤条 `[data-ustep]`，`UI.unitStep / UI.unitStepFor`；底部 上一步/下一步；头部保留 `#learn`（测试依赖它）。
  - 新增 `#/listen`（`startListen/renderListen`，三层：听词选义 → 听句选义 → 听音选拼写）与 `#/reading`（`startReading/renderReading`，三轮对话理解，用 `DATA.scenes[].lines/quiz`）。
  - 首页工具行加 `#toListen` `#toReading` 两个入口。
  - CSS 末尾加了 `.ustep/.ubtn`、`.lsn-view/.rdg-view/.rdg-text` 以及 `@media(max-width:760px){.stage{min-height:0}}`（一屏答题）。
  - 测试：`ui.test.cjs` 单元页断言改成「本单元词汇 + 5 步步骤条 + 第 3 步语法卡」；结果 158 通过 / 0 失败，engine 96/0。
- **原生版**：
  - 新增 `TestActivity.java`（mode = `word` / `listen` / `reading`，可选 extra `unit` 按单元出题，最多 24 词）。整屏 LinearLayout，4 个选项 `weight=1` 平分高度（`height=0`），长释义换行不裁字；`Data.mark` 在第三轮结束时写入。
  - `MainActivity`：`openTest(mode)`；「测验」卡片与首页「开始今天的单词测试」→ `TestActivity(word)`；学习页新增 🎧 听力测试 / 📖 阅读理解 两张卡片（`studyCard` 里 `isTest` 分支）；`button()` 允许换行（`setSingleLine(false) / setMaxLines(3) / setMinWidth(0) / setMinHeight(0)`，padding 8/4）。
  - `StudyActivity`：`showUnit` 重写成 5 步（字段 `unitStep`），步骤条 + 上一步/下一步；`openTest(mode, unit)`；返回键先退步骤再退单元；`button()` 同样改成不裁字。
  - `AndroidManifest`（原生）注册 `.TestActivity`。
- 注意：`StudyActivity` 里 `Data.unit()` 的字段是 `phrases` / `gram`（字符串数组），不是网页版的 `phr` / `gram`（h 索引）——原生读 `phrases`。
- 构建：`powershell -File _build\build_wk_native.ps1` → `Wortkarten-1.5.0.apk`；`_build\build_wk.ps1` → `Wortkarten-1.5.0-webview.apk`（会把最新 `deutsch-wortkarten.html` 拷进 assets）。
- 发布：`_cards\_gh_publish_two.py --version v1.5.0 --apk Wortkarten-1.5.0.apk --apk2 Wortkarten-1.5.0-webview.apk --html deutsch-wortkarten.html`。

## §25 v1.6.0 · 德福长文阅读 + 一词多义 + 更多例句（2026-12-27）

- 版本 **1.6.0**（versionCode 8）；两处 AndroidManifest、两个构建脚本、README、CHANGELOG 已同步。
- 新数据（`_cards/data/`）：
  - `LESEN_TDF.json`：4 篇德福风格长文（tdf1 社会 290 词 / tdf2 科学 243 / tdf3 交通 256 / tdf4 职场 248），每篇 4 道四选一，字段 `{id,lvl,t,topic,paras[],w,q:[{q,o[4],a,why}]}`，题干/选项/解析全德语。
  - `SENSES.json`：48 个多义词、128 个义项、48 条补充例句，字段 `{term: {s:[[中文,德语例句,中文翻译],...], e:[[德语,中文],...]}}`。
- 构建链：`build_data.py` 把 `senses` / `lesen` 塞进 `data.js`（`DATA.senses` / `DATA.lesen`）；`build_native_data.py` 同样塞进 `wk.json`（`Data.senses` / `Data.lesen`）。**改完数据要跑 build_data.py + build_native_data.py + build.py，再打 APK**（build_wk_native.ps1 只在 wk.json 不存在时才生成它）。
- 网页版：`renderReading` 重写为德福长文（`.rdg-wrap` flex 列：`.rdg-art` 内部滚动 + `.rdg-qa` 固定在下）；词卡背面和 `openWord` 弹窗加了「一词多义 / 更多例句」。
- 原生版：`TestActivity` 阅读模块改用 `Data.lesen`（ScrollView 正文 + 固定选项区）；`Data.java` 新增 `senses` / `lesen` 静态字段并在 `load()` 里读；`MainActivity` 词卡背面加多义项与更多例句（需要 `import org.json.JSONArray`）。
- 测试：engine 96/0，ui 169/0（新增德福长文断言：≥4 段、每题 4 选项、题干无中文）。
- 构建：`Wortkarten-1.6.0.apk`、`Wortkarten-1.6.0-webview.apk`；发布命令同 §24 换版本号即可。

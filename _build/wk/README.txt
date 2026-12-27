Wortkarten 词卡 · Android 打包说明
=====================================

产物：Wortkarten-5.0.apk（含内置离线德语语音 11617 条 + 426 个视频的要点与逐句转写，约 116 MB（含 2748 张页面图 61.7 MB），签名 v1+v2+v3）
包名：com.dsh.wortkarten（与旧的 com.dsh.deutscha1b2 并存，可同时安装）
minSdk 23 / targetSdk 34，标签「Wortkarten 词卡」

零、这一版新增
  · 2026-12-24 词库复审：6316 → 6573 词（删 93 条重复的变位/复数条目，补 251 个缺失基础词 + 63 个书里新词 + 36 个 OCR 教材新词）；
    语法 63 专题 / 215 题（有题 58/63），HANDBOOK 43 专题审校修 6 处；音频按新下标重映射（w 6573 / e 4697）。
    删词后旧的 w/e 音频下标会错位，重映射脚本 _cards/_audio_remap.py（旧目录备份 _build/tts/audio_prev）。
  · 2026-12-24 视频摘要修正（whisper language=zh 把德语写成英语）：Hello→Hallo、Hanover→Hannover、Nominative→Nominativ、
    Inspector→Inspektor、catalog→Katalog、surfing→Surfen、Fitness Center→Fitnesscenter、Yoga Course→Yogakurs、
    Housemaster→Hausmeister、Party Service→Partyservice、Marketing Manager→Marketingmanager、Personal Manager→Personalmanager、
    Student Activities→Studentenaktivitäten、Information Center→Informationszentrum。脚本 _cards/_fix_videos_en.py
    （gw 15 / kp 4 / sg 87 句，备份 VIDEOS.json.bak_en）。Sweet Dreams（店名）、Who's Who（标题）、Wheel Map（项目名）、
    Park Ranger（德国官方职业名）保留。sg 里仍有大量 ASR 英文噪声（the/and/is…），只能当大意看。
  · 2026-12-24 #/tiles 改成沉浸式拍立得词卡（全屏 + 浅色纸面 + 上下自由滑动），详见下面「零」里的拍立得条目。
  · 2026-12-24 资料库「看图」：图解词典 6 本 + 绘本漫画 19 本共 2748 页渲染成 WebP（480px/q45，61.7 MB），
    放在 assets/img/lib/<书序号>/<页>.webp（脚本 _cards/_build_images.py，LIBRARY.json 每本多 img: 页数）。
    资料库每本书多一张缩略图 + 「🖼 看图 · N 页」按钮，点开是整屏翻页查看器（#/libimg/<bi>：‹ › / 点图翻页 / 左右滑动 / 键盘 ←→）。
  · 每日 20 词：每天固定 20 个词（到期复习词 + 下一课新词，不够时用学过的词补满），当天内稳定；
    首页「今日学习」按设置里「每次学习的词数」（5/10/15/20）从今日列表里取词，进度按不同单词算。
  · 拼写测试（#/spell）：看中文写德语，范围可选今日 20 词 / 今天练过的词 / 待复习词 / 易错词 / A1–B2；
    不改光点，只记对错与正确率，错词可立刻重测；支持首字母提示、听发音、不会看答案。
  · 情景交际（#/scenes）：16 个 A1–B1 生活场景（问候、点餐、问路、就医、求职、紧急求助…），
    每场景含对话（可逐句朗读）、常用句型、3 道情景选择题与解析。台词与句型语音已内置 s/ 目录。
  · 词义选择题改动：选错直接记「未知」（10 分钟后复习），选对才让自评「已知/模糊/未知」。
  · 视频要点（#/videos）：E:\德语 的 426 个课程视频（约 97.6 小时）用 faster-whisper small 离线转写，
    每个视频 3–5 条要点 + 逐句转写（带时间戳）；可按等级筛选、按课折叠、全文搜索（搜「虚拟式」能找出讲过它的视频）。
    387 个视频能对上词库里的课程单元，视频页可直接「学这一课」。首页 → 学习工具 → 🎬 视频要点。
  · 资料库（#/library）：E:\BaiduNetdiskDownload 与 E:\德语 的电子书 42 本全部入库（43 个 PDF，其中 1 个是重复副本，
    按正文 md5 去重）。原来只有 10 本有文字层；另外 32 本用 OCR 文字入库（LIBRARY.json 里 "ocr": true，
    页面有「OCR 文字」徽标），全库正文 7,137,376 字（之前 151 万字）；讲义 40 份仍从库里移除（源文件都还在磁盘上）。
    首页 → 学习工具 → 📚 资料库。
  · 沉浸式拍立得词卡（#/tiles，2026-12-24 改版）：**全屏 + 浅色纸面**（浅米色渐变底，白纸卡面铺满整屏，一屏一张，卡间无间距），
    照片区是 emoji + 德语词（每词不同色调），底部留白写"轻点翻面"；整份今日计划（20 张）一次性渲染，上下自由滑动（overflow-y:auto，不吸附、不分页），
    点卡片翻面看中文/例句 + 「✓ 会 / ✗ 忘了」，评分后自动滚到下一张未评的；顶栏（absolute 浮层）🔀 打乱 / ✕ 退出，底栏 ‹ › 滚一张卡 + "3 / 20 张"。
    手机/桌面/外屏（277×288）都是同样布局（[data-surface="cover"] 只改字号/内边距）。首页按钮「📸 拍立得词卡」进入。
    翻面是 2D 的（.tile.on .tile-in 跑 @keyframes tileFlip：scaleX 1→.04→1），正反面用 opacity/visibility 切换，
    没有 perspective / preserve-3d / rotateY —— 早先用 rotateY(180deg)+backface-visibility:hidden 时某些 WebView 会把背面文字镜像显示，2026-12-24 已改掉。
    进词卡页时 body 加 tiles-on → .shell 的 z-index 抬到 70（否则 z-index:50 的底部导航会盖在整屏卡上）。

一、目录
  _build/wk/AndroidManifest.xml
  _build/wk/res/                图标与主题色
  _build/wk/java/...            MainActivity（WebView + 德语 TTS + 8787 同步服务）
  _build/wk/assets/index.html   由 deutsch-wortkarten.html 自动复制，并注入 __WK_AUDIO_BASE__
  _build/wk/assets/audio/       内置语音（由 _build/tts 同步过来）：w/ 词条 6573、e/ 例句 4697、p/ 常用句 150、x/ 试听 3、s/ 情景台词与句型 194
  _build/sdk/                   build-tools 34.0.0 + platforms/android-34
  _build/build_wk.ps1           一键打包
  _build/add_dex.py             把 classes.dex 塞进 apk
  _build/make_icons.py          生成羊皮纸风格图标（5 种密度 + 自适应前景）

二、内置语音（本地合成，不联网、不依赖系统 TTS）
  _build/tts/gen.py             Piper 离线合成 → wav → ffmpeg libopus（24 kbps 词条 / 20 kbps 例句）
  _build/tts/words.tsv          索引 \t 词条 \t 例句（来自 _cards/src/data.js）
  _build/tts/run_gen.ps1        并行分片跑法：-Mode words|examples|phrases|extras|scenes -Shards N
  _build/tts/mk_scenes_tsv.cjs  从情景交际数据生成 scenes.tsv：node mk_scenes_tsv.cjs（顺序与页面 audioMap 一致）
  _build/tts/scenes.tsv         索引 \t 情景台词/句型（去重后 194 条，对应 audio/s/<索引>.opus）
  模型：de_DE-thorsten-high.onnx（rhasspy/piper-voices，经 hf-mirror 下载）+ .onnx.json
  运行环境：pip install piper-tts（已装 1.9.1）；ffmpeg 在 C:\Users\Administrator\tools\ffmpeg\bin

三、重新打包
  python _cards\build.py
  powershell -ExecutionPolicy Bypass -File _build\build_wk.ps1

  流程：aapt2 compile → aapt2 link → javac → d8 → zip dex → zipalign → apksigner
  JDK：C:\Program Files\Java\jdk-21.0.10
  签名：_build/release.keystore，alias=deutsch，口令 deutsch2026

四、坑
  1. javac 21 + d8 8.2 对「非静态内部类」（带 this$0）会抛
     NullPointerException: String.length() because "<parameter1>" is null。
     所以 MainActivity 里所有内部类都写成 static，用显式的 act 字段回指 Activity。
  2. WebView 要开 setAllowUniversalAccessFromFileURLs(true)，
     否则 file:// 页面 fetch 局域网 http:// 会被拦；manifest 里还要 usesCleartextTraffic。
  3. 外屏/折叠屏：manifest 已声明 resizeableActivity + configChanges，
     旋转与折叠不会重建 Activity。
  4. 内置语音是页面用 new Audio("audio/w/<索引>.opus") 播的，要求 WebView 允许 file 访问
     （setAllowFileAccess(true) + setMediaPlaybackRequiresUserGesture(false)，已开）。

五、App 内的两个 JS 桥
  AndroidTTS：speak(text[,rate]) / status() / openSettings() / available()
  AndroidSync：start(json) → 返回 "ip:8787" / stop() / running() / address() /
               ip() / publish(json) / takePending() → 对方推来的 JSON
  同步页在检测到 AndroidSync 时才会显示「开启接收」面板。
  语音优先级：内置 opus（词条/例句/常用句）→ AndroidTTS → Web Speech。
  只有内置语音覆盖不到的文字才会走系统 TTS。

六、视频要点 / 资料库 的数据怎么来的
  1. 清单：_cards/_video_inventory.py → _cards/_video_inventory.json（E:\德语 下 426 个 mp4 的时长/分辨率）
  2. 转写：_cards/_asr_worker.py（faster-whisper small，CPU int8，VAD，language=zh）
     6 个进程并行抢任务，结果在 _cards/_asr/<索引>.json，每段 [起, 止, 文字]
     模型（_cards/_wmodels/small，483 MB）与 426 个转写 JSON 跑完已删除，正文都在
     _cards/data/VIDEOS.json 的 sg 字段里（426 个视频共 1,780,581 字，43,000+ 句）
  3. 要点：_cards/_asr/_summ_*.json（46 个文件，分批让 LLM 读转写后写的 3–5 条要点 + 德语词，
     426 个视频全部有），没有摘要时才用 _cards/_mk_videos.py 里的启发式抽取兜底
  4. 合成：python _cards/_mk_videos.py → _cards/data/VIDEOS.json（426 条，含全文转写）
           python _cards/_mk_library.py → _cards/data/LIBRARY.json（42 本书；_pdf_textvol.json 里 83 个 PDF 逐个过
           looks_like_text()：正文<200字 / 乱码>5% / >10 个 http 水印 / >20 个 ScanImage → 判为「没文字层」，
           再用 _cards/_ocr/fixed/NN.json 的 OCR 文本顶上；OCR 文本 <200 字才不入库；正文 md5 重复的副本只留一本）
   OCR 全量入库（2026-12-24 跑完，33 本 5988 页，约 2 小时，22 进程并行，约 1.5 s/页）：
     python _cards/_ocr_all.py 22        → _cards/_ocr/NN.json（每本一个，断点续跑：已有就跳过）
     python _cards/_mk_dict.py           → _cards/_ocr/_dict.json（48257 词，OCR 独有 9995）
     python _cards/_ocr_fix.py           → _cards/_ocr/fixed/NN.json（DP 分词补空格 + 修 umlaut/ß）
     python _cards/_mk_library.py        → LIBRARY.json（32 本 "ocr": true）
   OCR 文字：中文很好，德语词间空格常丢、变音常错（uber/horen/ubungen/strabe），修复脚本救回一部分，
   不能当权威德语原文引用。
  然后照常 python _cards/build_data.py && python _cards/build.py
  5. 重新跑全部转写（约 3 小时）：从 hf-mirror 下 Systran/faster-whisper-small 到
     _cards/_wmodels/small，再并行启动 python _cards/_asr_worker.py 0 … 5
  注意：转写是机器识别，德语词常被识别成中文同音字，要点只保证「大意」，不能当逐字稿引用。
